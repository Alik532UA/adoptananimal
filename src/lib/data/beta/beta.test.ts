// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ALL_BETA_CHECKS, BETA_TABS, BETA_UNCOVERED_ROUTES } from './tabs';
import { HIDDEN_ROUTES } from '#lib/config.ts';
import hiddenRoutes from '#lib/i18n/hidden-routes.json';
import { LOCALES } from '#lib/i18n/locales.ts';

/**
 * The checklist is data, and this is what makes that worth anything
 * (BETA-CHECKLIST-v8 § 5).
 *
 * The expensive failure of a checklist is not a wrong item — it is **falling behind**:
 * the code changed, the item stayed, and a person ticks «checked» on something that is
 * no longer there. A rule written in prose catches that whenever somebody re-reads the
 * prose. An invariant catches it on every run.
 *
 * Two rules of § 2.4 and § 3 are absent from this file on purpose: `test` being
 * required for `covered` and forbidden for the rest is held by the type
 * (`CoverageClaim`), and so is the presence of both languages. An invariant that
 * cannot fail is noise, and the canon says as much about writing «every controller has
 * a reset» for controllers that need none.
 *
 * Zero violations today. That is the point: the list is new, and these hold it to the
 * shape it was written in rather than proving it once.
 *
 * Reverse experiment (AI-AGENT-PITFALLS-v8 § 1.1) — in the commit message that added
 * this file, one mutation per check.
 */

/**
 * Джерела САМОЇ сторінки й рядка пункта — окремо від решти проєкту.
 *
 * Правила § 8 говорять про те, що є на ЦІЙ сторінці: `beta-lang-btn`,
 * знайдений у чужому компоненті, нічого не довів би.
 */
const PAGE_PATH = `src/routes/[[lang=lang]]/${hiddenRoutes.betaChecklist}/+page.svelte`;
const PAGE_SOURCE = readFileSync(PAGE_PATH, 'utf8');
const ROW_SOURCE = readFileSync('src/lib/components/beta/BetaCheckRow.svelte', 'utf8');

const walk = (dir: string, out: string[] = []): string[] => {
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) walk(full, out);
		else out.push(full.replace(/\\/g, '/'));
	}
	return out;
};

/**
 * Every route of the site, derived from disk rather than from a second hand-kept list.
 *
 * `src/routes/[[lang=lang]]/adopt/cat/[slug]/+page.svelte` → `/adopt/cat/[slug]`. The
 * language segment comes off because a tab answers for a page, not for a translation.
 */
const routesOnDisk = (): string[] =>
	walk('src/routes')
		.filter((f) => f.endsWith('/+page.svelte'))
		.map((f) =>
			f
				.replace(/^src\/routes/, '')
				.replace(/\/\+page\.svelte$/, '')
				.replace('/[[lang=lang]]', '')
		)
		.map((path) => path || '/');

// --- locators, resolved the way the browser assembles them (§ 5.3) ------------

/**
 * A locator in this project is often written across two files:
 * `<DropdownMenu testId="theme" />` in one, `data-testid="{testId}-toggle-btn"` in the
 * other — and the string `theme-toggle-btn` exists in neither. Collecting raw
 * `data-testid` literals and calling that the set of locators would reject correct
 * names and, worse, accept invented ones: a bare `*` pattern matches anything.
 */
const svelteFiles = walk('src').filter((f) => f.endsWith('.svelte'));

const markupOnly = (source: string) =>
	source.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '');

/** Values handed to a `testId`/`scope` prop anywhere in the markup. */
const propValues = (name: string): string[] => [
	...new Set(
		svelteFiles.flatMap((f) =>
			[
				...markupOnly(readFileSync(f, 'utf8')).matchAll(new RegExp(`\\b${name}="([^"{]+)"`, 'g'))
			].map((m) => m[1])
		)
	)
];

/** A `{…}` or `${…}` interpolation inside a data-testid value. */
const HOLE = /\$?\{[^}]*\}/g;

/** What a hole is allowed to be: a real discriminator, or the `*` a check writes. */
const HOLE_SOURCE = '([\\w-]+|\\*)';

/** Raw patterns as written, holes and all. */
const rawPatterns = (): string[] => {
	const found: string[] = [];
	for (const file of svelteFiles) {
		const source = markupOnly(readFileSync(file, 'utf8'));
		for (const m of source.matchAll(/data-testid="([^"]*)"/g)) found.push(m[1]);
		for (const m of source.matchAll(/data-testid=\{`([^`]*)`\}/g)) found.push(m[1]);
		for (const m of source.matchAll(/data-testid=\{([^}]*'[^}]*)\}/g)) {
			for (const lit of m[1].matchAll(/'([^']+)'/g)) found.push(lit[1]);
		}
	}
	return [...new Set(found)];
};

/**
 * Patterns turned into matchers. A leading `{prop}` is expanded with the values that
 * prop actually receives; an interior hole becomes `*`. Without the expansion step
 * `{testId}-toggle-btn` would become `*-toggle-btn` and accept `banana-toggle-btn`.
 */
const locatorMatchers = (): RegExp[] => {
	const prefixes = new Map([
		['testId', propValues('testId')],
		['scope', propValues('scope')]
	]);

	const expanded: string[] = [];
	for (const pattern of rawPatterns()) {
		const lead = pattern.match(/^\$?\{(\w+)\}/);
		const values = lead ? prefixes.get(lead[1]) : undefined;

		if (lead && values?.length) {
			for (const value of values) expanded.push(value + pattern.slice(lead[0].length));
		} else {
			expanded.push(pattern);
		}
	}

	// A hole accepts either a real discriminator or the `*` a check writes in its place
	// (§ 5.3: `reserve-animal-*-btn`). Only where the source HAS a hole: a `*` standing
	// in for a literal segment would let an invented name through.
	//
	// Built from chunks rather than by escaping the pattern: a testid is kebab-case, so
	// the chunks carry no metacharacters, and the holes are the only thing that varies.
	return expanded.map((pattern) => new RegExp(`^${pattern.split(HOLE).join(HOLE_SOURCE)}$`));
};

describe('чеклист бета-тестування', () => {
	const matchers = locatorMatchers();

	it('перевірка жива: пункти й локатори знайдено', () => {
		expect(ALL_BETA_CHECKS.length, 'пунктів немає — перевіряти нічого').toBeGreaterThan(20);
		expect(matchers.length, 'локаторів не знайдено — резолвер шукає не там').toBeGreaterThan(40);
	});

	it('сторінка чеклиста є і прихована через hidden-routes.json (§ 4.1)', () => {
		const route = `/${hiddenRoutes.betaChecklist}`;
		expect(existsSync(PAGE_PATH)).toBe(true);
		expect(HIDDEN_ROUTES).toContain(route);
		expect(BETA_UNCOVERED_ROUTES).toContain(route);
	});

	it('кожен маршрут заявлений рівно однією вкладкою (§ 5.1)', () => {
		const claimed = new Map<string, string[]>();
		for (const tab of BETA_TABS) {
			for (const route of tab.routes) claimed.set(route, [...(claimed.get(route) ?? []), tab.id]);
		}

		const routes = routesOnDisk();
		const unclaimed = routes.filter(
			(route) => !claimed.has(route) && !BETA_UNCOVERED_ROUTES.includes(route)
		);
		expect(unclaimed, `сторінка є, а перевіряти її нічим: ${unclaimed.join(', ')}`).toEqual([]);

		const twice = [...claimed].filter(([, tabs]) => tabs.length > 1);
		expect(twice.map(([route, tabs]) => `${route}: ${tabs.join(', ')}`)).toEqual([]);

		const ghosts = [...claimed.keys()].filter((route) => !routes.includes(route));
		expect(ghosts, `вкладка заявляє маршрут, якого немає: ${ghosts.join(', ')}`).toEqual([]);
	});

	it('covered називає файл тесту, і файл існує (§ 5.2)', () => {
		const missing = ALL_BETA_CHECKS.filter(
			(check) => check.coverage === 'covered' && !existsSync(check.test)
		).map((check) => `${check.id} → ${'test' in check ? check.test : ''}`);
		expect(
			missing,
			`твердження про покриття гниє швидше за сам пункт:\n${missing.join('\n')}`
		).toEqual([]);
	});

	it('пункт, що просить натиснути, називає локатор (§ 5.3)', () => {
		const PRESS_UK = /натисн|тисніть|торкн|клацн|клікн|оберіть|виберіть/i;
		const PRESS_EN = /\b(press|click|tap|select|choose|pick)\b/i;
		const ukBody = (c: (typeof ALL_BETA_CHECKS)[number]) =>
			[c.text.uk, ...(c.steps?.uk ?? [])].join(' ');
		const enBody = (c: (typeof ALL_BETA_CHECKS)[number]) =>
			[c.text.en, ...(c.steps?.en ?? [])].join(' ');
		const naked = ALL_BETA_CHECKS.filter(
			(check) => (PRESS_UK.test(ukBody(check)) || PRESS_EN.test(enBody(check))) && !check.testid
		).map((check) => check.id);
		expect(naked, `неперевірний за побудовою: ${naked.join(', ')}`).toEqual([]);
	});

	it('кожен названий локатор існує в розмітці (§ 5.3)', () => {
		const unknown = ALL_BETA_CHECKS.filter((check) => check.testid)
			.filter((check) => !matchers.some((re) => re.test(check.testid as string)))
			.map((check) => `${check.id} → ${check.testid}`);
		expect(unknown, `локатора немає в джерелах:\n${unknown.join('\n')}`).toEqual([]);
	});

	it('id унікальні й мають форму {вкладка}_{номер} (§ 5.4)', () => {
		const ids = ALL_BETA_CHECKS.map((check) => check.id);
		expect(ids.length, 'дублікат id стирає людині прогрес').toBe(new Set(ids).size);

		const wrong: string[] = [];
		for (const tab of BETA_TABS) {
			for (const check of tab.checks) {
				if (!new RegExp(`^${tab.id}_\\d+$`).test(check.id)) wrong.push(`${check.id} у ${tab.id}`);
			}
		}
		expect(wrong).toEqual([]);
	});

	it('тексти й категорії непорожні, англійський без кирилиці (§ 5.4)', () => {
		const problems: string[] = [];
		for (const check of ALL_BETA_CHECKS) {
			for (const [field, value] of [
				['text', check.text],
				['category', check.category]
			] as const) {
				if (!value.uk.trim()) problems.push(`${check.id}: ${field}.uk порожній`);
				if (!value.en.trim()) problems.push(`${check.id}: ${field}.en порожній`);
				// Забутий переклад: тип бачить рядок, а не мову, якою він написаний.
				if (/[Ѐ-ӿ]/.test(value.en)) problems.push(`${check.id}: ${field}.en кирилицею`);
				if (!/[Ѐ-ӿ]/.test(value.uk)) problems.push(`${check.id}: ${field}.uk не українською`);
			}
		}
		expect(problems, problems.join('\n')).toEqual([]);
	});

	it('в українському тексті один вид апострофа (§ 5.4)', () => {
		// Два різні апострофи ламають пошук по чеклисту, а шукати в ньому доводиться
		// щоразу, коли зі звіту треба знайти пункт за словом. Проєкт поза цією текою
		// вживає всі три; тут — рівно U+2019.
		const wrong = ALL_BETA_CHECKS.filter((check) => /[Ѐ-ӿ]['ʼ‘][Ѐ-ӿ]/.test(check.text.uk)).map(
			(check) => check.id
		);
		expect(wrong, `не U+2019: ${wrong.join(', ')}`).toEqual([]);
	});

	it('текст не починається з номера і не називає внутрішнього (§ 2.1, § 2.2)', () => {
		const numbered = ALL_BETA_CHECKS.filter((check) => /^\s*\d+[.)]/.test(check.text.uk));
		expect(
			numbered.map((c) => c.id),
			'номер малює сторінка з позиції'
		).toEqual([]);

		// Людина, яка згодилася потикати сайт, не знає, що таке локатор чи руна.
		const internals = /data-testid|\$state|\$derived|\.svelte|\.ts\b|localStorage|синглтон/i;
		const leaked = ALL_BETA_CHECKS.filter(
			(check) => internals.test(check.text.uk) || internals.test(check.text.en)
		).map((check) => check.id);
		expect(leaked, `внутрішні назви в тексті: ${leaked.join(', ')}`).toEqual([]);
	});

	it('кроки виконання валідні, парні й без внутрішніх назв (§ 2.1)', () => {
		const internals = /data-testid|\$state|\$derived|\.svelte|\.ts\b|localStorage|синглтон/i;
		const bad: string[] = [];
		for (const check of ALL_BETA_CHECKS) {
			if (!check.steps) continue;
			if (check.steps.uk.length === 0 || check.steps.uk.length !== check.steps.en.length) {
				bad.push(`${check.id}: порожні чи непарні кроки`);
			}
			if (check.steps.uk.some((s) => !s.trim()) || check.steps.en.some((s) => !s.trim())) {
				bad.push(`${check.id}: порожній крок`);
			}
			if (check.steps.uk.some((s) => !/[Ѐ-ӿ]/.test(s))) {
				bad.push(`${check.id}: крок uk не українською`);
			}
			if (check.steps.en.some((s) => /[Ѐ-ӿ]/.test(s))) {
				bad.push(`${check.id}: кирилиця в англійському кроці`);
			}
			if ([...check.steps.uk, ...check.steps.en].some((s) => /^\s*\d+[.)]/.test(s))) {
				bad.push(`${check.id}: номер у кроці`);
			}
			if (check.steps.uk.some((s) => /[Ѐ-ӿ]['ʼ‘][Ѐ-ӿ]/.test(s))) {
				bad.push(`${check.id}: не U+2019 у кроці`);
			}
			if ([...check.steps.uk, ...check.steps.en].some((s) => internals.test(s))) {
				bad.push(`${check.id}: внутрішня назва в кроці`);
			}
		}
		expect(bad, bad.join('\n')).toEqual([]);
	});

	it('у кожної вкладки є пункт для людини і пункт-межа (§ 5.4, § 2.3)', () => {
		const noManual = BETA_TABS.filter(
			(tab) => !tab.checks.some((check) => check.coverage === 'manual')
		).map((tab) => tab.id);
		expect(noManual, `вкладка, де все покрито машиною, марнує час людини: ${noManual}`).toEqual([]);

		const noBoundary = BETA_TABS.filter((tab) => !tab.checks.some((check) => check.negative)).map(
			(tab) => tab.id
		);
		expect(noBoundary, `вкладка без «не мусить»: ${noBoundary}`).toEqual([]);
	});

	/**
	 * § 3.4 `BETA-LEVEL-BALANCE` — сильніша умова, ніж «хоч один manual».
	 *
	 * Контрольна група корисна доти, доки лишається групою, а не списком: кожен
	 * `covered` витрачає час живої людини там, де автотест уже дивиться. Один
	 * `manual` на вкладку рятує від найгіршого, але не від перекосу — а саме
	 * перекіс і знайшов порівняльний прохід по дев'ятьох реалізаціях чеклиста.
	 */
	/**
	 * § 3.4 `BETA-LEVEL-BALANCE`: борг — числом, що лише спадає.
	 *
	 * ## Що саме тут не так
	 *
	 * На 2026-09-14 у чеклисті 15 пунктів `manual`, 11 `testable` і 26 `covered`.
	 * Тобто більшу частину часу жива людина витрачає там, де автотест уже
	 * дивиться, і перекіс не в одній вкладці, а в УСІХ ШЕСТИ. Це не дрібниця
	 * розкладки: контрольна група корисна доти, доки лишається групою.
	 *
	 * ## Чому борг, а не «полагодити зараз»
	 *
	 * Полагодити можна двома способами, і обидва — рішення про ЗМІСТ, а не про
	 * код. Дописати `manual`-пункти означає написати одинадцять нових перевірок,
	 * а пункт пишеться ПІСЛЯ читання коду й перевірки на живому сайті (§ 7.2): з
	 * дев'яноста пунктів першого чеклиста вісім описували неправду, і кожен такий
	 * коштує двічі — його проходять, а потім розбирають звіт. Прибрати частину
	 * `covered` означає вирішити, які саме перевірки людині більше не потрібні, —
	 * і це теж не механічна заміна.
	 *
	 * Тому тут рівно те, що вже працює в цьому наборі проєктів для стелі SLOC і
	 * для боргу ESLint: **перелік чисел, які можна лише зменшувати**. Нова
	 * перекошена вкладка червонить прогін одразу; наявна може вирівнятися й тоді
	 * зникнути зі списку, а «відросте» назад — теж червоне.
	 */
	const COVERED_DEBT: Readonly<Record<string, number>> = {
		common: 8,
		home: 4,
		lists: 4,
		animal: 4,
		apply: 3,
		favorites: 3
	};

	it('у вкладці covered не переважає manual понад записаний борг (§ 3.4)', () => {
		const counts = BETA_TABS.map((tab) => {
			const n = (level: string) => tab.checks.filter((c) => c.coverage === level).length;
			return { id: tab.id, manual: n('manual'), covered: n('covered') };
		});

		// Новий перекіс — там, де боргу не записано взагалі.
		const fresh = counts
			.filter((row) => row.covered > row.manual && !(row.id in COVERED_DEBT))
			.map((r) => `${r.id}: covered ${r.covered} > manual ${r.manual}`);
		expect(
			fresh,
			'нова перекошена вкладка: контрольна група більша за роботу, і людина витрачає\n' +
				'час там, де автотест уже дивиться'
		).toEqual([]);

		// Записаний борг може лише спадати.
		const grown = counts
			.filter((row) => row.id in COVERED_DEBT && row.covered > COVERED_DEBT[row.id])
			.map((r) => `${r.id}: covered ${r.covered} проти записаних ${COVERED_DEBT[r.id]}`);
		expect(grown, 'борг ВИРІС — перелік існує лише для того, щоб число спадало').toEqual([]);
	});

	it('перелік боргу не містить вкладок, які вже вирівнялися', () => {
		// Дзеркальна половина: запис, який більше нічого не тримає, — це брехня про
		// стан проєкту, і саме такі записи переживають свою причину найдовше.
		const settled = Object.keys(COVERED_DEBT).filter((id) => {
			const tab = BETA_TABS.find((t) => t.id === id);
			if (!tab) return true;
			const n = (level: string) => tab.checks.filter((c) => c.coverage === level).length;
			return n('covered') <= n('manual');
		});
		expect(settled, 'вкладка вирівнялася — приберіть її з COVERED_DEBT').toEqual([]);
	});

	/**
	 * § 5.6 `BETA-LOCATOR-PER-CHECK` + TESTID-AND-NAMING § 1.2.
	 *
	 * Обидва правила стояли в каноні, і не падало жодне: за форму `id`
	 * (`{вкладка}_{номер}`) і за форму локатора (без підкреслень) відповідали
	 * різні перевірки, а місце, де одне переходить у друге, не дивився ніхто.
	 */
	it('локатор пункта виходить із id чистим, без підкреслень (§ 5.6)', () => {
		const inRow = [...ROW_SOURCE.matchAll(/data-testid="(beta-[^"]*)"/g)].map((m) => m[1]);
		expect(inRow.length, 'перевірка мертва: локаторів у рядку не знайдено').toBeGreaterThan(0);

		expect(
			inRow.filter((id) => /\{\s*check\.id\s*\}/.test(id)),
			'локатор бере check.id без переведення в kebab-case'
		).toEqual([]);
		expect(
			inRow.filter((id) => id.includes('_')),
			'підкреслення в локаторі'
		).toEqual([]);

		// Порядок сегментів — канонічний: `beta-vote-{id}-{стан}-btn`, а не
		// `beta-check-{id}-vote-{стан}-btn`. Два імені на той самий елемент у
		// десяти реалізаціях коштують дорожче, ніж одне перейменування тут.
		expect(
			inRow.some((id) => id.startsWith('beta-vote-')),
			'стан відповіді під чужою назвою'
		).toBe(true);
	});

	/**
	 * § 8.3 `BETA-OWN-LANG-BTN`.
	 *
	 * Правило стоїть у каноні з 9.0 і не виконувалося тут саме тому, що не мало
	 * входу: пункти живуть двома мовами, інтерфейс сайту має чотири, і людина,
	 * чий сайт відкрився нідерландською, бачила чеклист англійською без жодного
	 * способу перемкнути його на українську. Умова читається з того самого
	 * переліку локалей, що й решта i18n, — інакше це другий список (§ 5.1).
	 */
	it('мов інтерфейсу більше двох — на сторінці є власна кнопка мови (§ 8.3)', () => {
		if (LOCALES.length <= 2) return;
		expect(PAGE_SOURCE, 'чеклист знає дві мови, сайт — чотири; перемкнути нічим').toContain(
			'data-testid="beta-lang-btn"'
		);
	});

	/**
	 * § 8.5.1 `BETA-VERSION-VISIBLE` і § 8.4 `BETA-SCREEN-LINKS`.
	 *
	 * Версія була на сторінці й доти — без локатора, тобто без способу довести,
	 * що вона нікуди не поділася. Перелік маршрутів вкладки лежав у даних
	 * невикористаним: його читав лише інваріант § 5.1 вище.
	 */
	it('на сторінці є версія, екрани вкладки й вихід (§ 8.4, § 8.5.1)', () => {
		expect(PAGE_SOURCE).toContain('data-testid="beta-version-text"');
		expect(PAGE_SOURCE, 'перелік екранів лишився лише для перевірок').toContain(
			'data-testid="beta-screen-'
		);
		expect(
			PAGE_SOURCE,
			'тестувальник приходить за прямим посиланням і лишається в пастці'
		).toContain('data-testid="beta-home-link"');
	});

	/**
	 * § 4.0 `BETA-NOINDEX-OVER-DISALLOW` — перевірка ПРОТИЛЕЖНОГО.
	 *
	 * `robots.txt` будувався з `HIDDEN_ROUTES`, тобто забороняв обхід тим самим
	 * сторінкам, які несуть `noindex`. Разом це гірше за кожне окремо: краулер,
	 * який виконав заборону, сторінку не завантажує, отже `noindex` не читає
	 * ніколи, і адреса, на яку хтось послався ззовні, лягає в індекс голим URL —
	 * прибрати його потім нічим.
	 */
	it('robots.txt не будується з переліку прихованих сторінок (§ 4.0)', () => {
		const robots = readFileSync('src/routes/robots.txt/+server.ts', 'utf8');
		const code = robots.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

		expect(code, 'Disallow знову будується з прихованих сторінок').not.toContain('HIDDEN_ROUTES');
		expect(code, 'перелік заблокованих для обходу адрес не читається').toContain('CRAWL_BLOCKED');
	});
});
