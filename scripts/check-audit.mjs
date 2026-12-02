// scripts/check-audit.mjs — `npm run audit:ci` (GATE-AUDIT) і `node scripts/check-audit.mjs signatures` (CI-CD-AND-TOOLS § 1.15).
// Обгортка і є `audit:ci`: поріг `high` і все дерево разом із devDependencies (DEPENDENCIES § 4.1) задані тут,
// а скрипт у package.json лише кличе її. Кожне дерево з власним lockfile — корінь і кожна тека `tools/*`
// (DEPENDENCIES § 2.4) — окремим прогоном. Знахідка — код 1, недоступність реєстру — попередження й код 0.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Мережевий збій: код Node у тексті помилки (`… failed, reason: connect ECONNREFUSED …`). */
const NETWORK =
	/\b(?:ETIMEDOUT|ESOCKETTIMEDOUT|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH)\b|network timeout/i;

/**
 * Збій запиту до реєстру npm друкує або полями відповіді
 * (`{ message: '503 Service Unavailable - POST …', statusCode: 503 }`), або кодом
 * (`{ error: { code: 'E503' | 'ENOLOCK', summary } }`). `E5xx` і мережа — недоступність.
 */
function outage(report) {
	const httpStatus = Number(
		report?.statusCode ?? /^E(\d{3})$/.exec(report?.error?.code ?? '')?.[1]
	);
	const text = [report?.message, report?.error?.code, report?.error?.summary]
		.filter(Boolean)
		.join(' ');
	return { down: httpStatus >= 500 || NETWORK.test(text), text };
}

/** Вердикт `npm audit --json`: код виходу для CI і рядок для журналу. */
export function verdict({ status, signal, stdout }) {
	if (signal)
		return { code: 0, note: `npm audit did not answer in time (${signal}), check skipped` };
	let report;
	try {
		report = JSON.parse(stdout);
	} catch {
		return { code: 1, note: 'npm audit printed no JSON, treated as a failure' };
	}
	const found = report?.metadata?.vulnerabilities;
	if (found) {
		const counts = ['critical', 'high', 'moderate', 'low']
			.map((level) => `${level} ${found[level] ?? 0}`)
			.join(', ');
		return { code: status === 0 ? 0 : 1, note: `audit completed (${counts})` };
	}
	const { down, text } = outage(report);
	if (down) return { code: 0, note: `registry unavailable (${text}), check skipped` };
	return { code: 1, note: `npm audit failed: ${text || 'unknown error'}` };
}

/** Вердикт `npm audit signatures --json`: `invalid` чи `missing` — знахідка, недоступність реєстру — попередження. */
export function signaturesVerdict({ status, signal, stdout }) {
	if (signal)
		return {
			code: 0,
			note: `npm audit signatures did not answer in time (${signal}), check skipped`
		};
	let report;
	try {
		report = JSON.parse(stdout);
	} catch {
		return { code: 1, note: 'npm audit signatures printed no JSON, treated as a failure' };
	}
	const invalid = Array.isArray(report?.invalid) ? report.invalid.length : undefined;
	const missing = Array.isArray(report?.missing) ? report.missing.length : undefined;
	if (invalid !== undefined || missing !== undefined) {
		const found = (invalid ?? 0) + (missing ?? 0);
		return {
			code: found === 0 && status === 0 ? 0 : 1,
			note: `signatures: ${invalid ?? 0} invalid, ${missing ?? 0} missing`
		};
	}
	const { down, text } = outage(report);
	if (down) return { code: 0, note: `registry unavailable (${text}), check skipped` };
	return { code: 1, note: `npm audit signatures failed: ${text || 'unknown error'}` };
}

/** Дерева з власним lockfile: корінь і кожна тека `tools/*` — з диска, а не з переліку в коді. */
export function trees() {
	const tools = existsSync('tools')
		? readdirSync('tools')
				.filter((name) => existsSync(`tools/${name}/package-lock.json`))
				.map((name) => `tools/${name}`)
		: [];
	return ['.', ...tools];
}

/**
 * Команда для дерева. Поріг — тут, бо обгортка і є `audit:ci`. `--include=dev` тримає devDependencies
 * в аудиті й тоді, коли їх вимикає середовище чи `.npmrc`: там лежать `svelte` і `@sveltejs/kit`.
 */
export function auditCommand(tree, signatures = false) {
	const prefix = tree === '.' ? '' : ` --prefix ${tree}`;
	return signatures
		? `npm audit signatures --json${prefix}`
		: `npm audit --audit-level=high --include=dev --json${prefix}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const signatures = process.argv[2] === 'signatures';
	let exit = 0;
	for (const tree of trees()) {
		if (!/^(?:\.|tools\/[\w.-]+)$/.test(tree)) {
			console.log(`${tree}: unsupported directory name, the tree was not audited`);
			exit = 1;
			continue;
		}
		const run = spawnSync(auditCommand(tree, signatures), {
			shell: true,
			encoding: 'utf8',
			timeout: 120_000,
			killSignal: 'SIGKILL'
		});
		const { code, note } = (signatures ? signaturesVerdict : verdict)(run);
		console.log(
			code === 0 && run.status !== 0
				? `::warning title=npm audit (${tree})::${note}`
				: `${tree}: ${note}`
		);
		exit = Math.max(exit, code);
	}
	process.exit(exit);
}
