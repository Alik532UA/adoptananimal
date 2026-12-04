import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { STORAGE_PREFIX } from '#lib/services/storagePrefix.ts';

const context = readFileSync(new URL('../PROJECT-CONTEXT.md', import.meta.url), 'utf8');

function registry(): Array<{ project: string; prefixes: string[] }> {
	return Array.from(
		context.matchAll(/^\|\s*([^|]+?)\s*\|\s*\x60([^\x60]+)\x60\s*\|\s*\x60([^\x60]+)\x60\s*\|/gm),
		(match) => {
			const [, project, prod, dev] = match;
			if (!project || !prod || !dev) return undefined;
			return { project: project.trim(), prefixes: [prod, dev] };
		}
	).filter((entry): entry is { project: string; prefixes: string[] } => entry !== undefined);
}

describe('storage namespace registry', () => {
	it('documents this app and has no overlapping origin prefixes', () => {
		const entries = registry();
		const prefixes = entries.flatMap((entry) => entry.prefixes);
		expect(entries.map((entry) => entry.project)).toContain('adoptananimal');
		expect(prefixes).toContain('adoptananimal_');
		expect(prefixes).toContain('adoptananimal-dev_');
		expect(prefixes).toContain(STORAGE_PREFIX);
		expect(STORAGE_PREFIX).toMatch(/^adoptananimal(-dev)?_$/);

		const overlaps = prefixes.flatMap((prefix, index) =>
			prefixes
				.filter((other, otherIndex) => index !== otherIndex && other.startsWith(prefix))
				.map((other) => `${prefix} → ${other}`)
		);
		expect(overlaps).toEqual([]);
	});

	it('first-frame keys come from the rendered project prefix, not literals', () => {
		const appHtml = readFileSync(new URL('./app.html', import.meta.url), 'utf8');
		const layout = readFileSync(new URL('./routes/+layout.svelte', import.meta.url), 'utf8');
		expect(appHtml).toContain('meta[name="theme-first-frame"]');
		expect(appHtml).toContain('firstFrame.key');
		expect(appHtml).toContain('firstFrame.styleKey');
		expect(appHtml).toContain('if (!firstFrame) return;');
		expect(appHtml).not.toContain("localStorage.getItem('adoptananimal_theme')");
		expect(layout).toContain('JSON.stringify(themeFirstFrame())');
	});

	it('uses rendered dev keys before paint and does nothing without metadata', () => {
		const appHtml = readFileSync(new URL('./app.html', import.meta.url), 'utf8');
		const script = appHtml.match(/<script>([\s\S]*?)<\/script>/)?.[1];
		expect(script).toBeTruthy();
		const prefix = 'adoptananimal-dev_';
		const keys: string[] = [];
		const attributes = new Map<string, string>();
		const firstFrame = {
			key: `${prefix}theme`,
			scheme: 'light-green',
			styleKey: `${prefix}style`,
			scrollbarKey: `${prefix}scrollbarMode`
		};
		const root = {
			setAttribute: (name: string, value: string) => attributes.set(name, value),
			classList: { add: () => undefined }
		};
		const document = {
			documentElement: root,
			querySelector: (selector: string) =>
				selector === 'meta[name="theme-first-frame"]'
					? {
							getAttribute: (name: string) =>
								name === 'content' ? JSON.stringify(firstFrame) : null
						}
					: { setAttribute: () => undefined }
		};
		runInNewContext(script!, {
			document,
			window: { matchMedia: () => ({ matches: false }) },
			localStorage: {
				getItem: (key: string) => {
					keys.push(key);
					return key === firstFrame.key ? 'orange-purple' : null;
				}
			}
		});
		expect(keys).toEqual([firstFrame.key, firstFrame.styleKey, firstFrame.scrollbarKey]);
		expect(attributes.get('data-theme')).toBe('orange-purple');

		keys.length = 0;
		runInNewContext(script!, {
			document: { documentElement: root, querySelector: () => null },
			window: { matchMedia: () => ({ matches: false }) },
			localStorage: { getItem: (key: string) => keys.push(key) }
		});
		expect(keys).toEqual([]);
		expect(() =>
			runInNewContext(script!, {
				document: {
					documentElement: root,
					querySelector: () => ({ getAttribute: () => '{invalid' })
				},
				window: { matchMedia: () => ({ matches: false }) },
				localStorage: { getItem: (key: string) => keys.push(key) }
			})
		).not.toThrow();
		expect(keys).toEqual([]);
	});
});
