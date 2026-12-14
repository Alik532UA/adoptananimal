#!/usr/bin/env node
/**
 * Checks the built site, not the source.
 *
 * A whole class of static-hosting defects is invisible in src/: a page that ends up
 * with an empty <body>, a canonical carrying the `sveltekit-prerender` placeholder
 * host, a route that was never generated, a link pointing outside the base path.
 * All of those look fine in the editor and 404 in production.
 *
 * Usage: node scripts/check-build.js [buildDir]
 */

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createRequire } from 'node:module';
import { checkGeo } from './check-geo.js';

const BUILD_DIR = process.argv[2] ?? 'build';
const failures = [];
const fail = (message) => failures.push(message);

/**
 * The site is served from https://host/<base>/, but the build directory IS the base:
 * `build/uk.html` answers `/<base>/uk`. So every path this script derives from a URL —
 * sitemap entry, canonical, alternate — has to have the base taken off first.
 *
 * It arrives by environment because only the workflow knows the repository name. When
 * it is missing, nothing looks broken here: paths just resolve against the wrong root,
 * and the run reports hundreds of failures that are all one misconfiguration. Guarded
 * at the bottom of the sitemap section.
 */
const BASE_PATH = (process.env.BASE_PATH ?? '').replace(/\/$/, '');

/** A URL (absolute or relative) as a path relative to the build root, base removed. */
const buildPath = (url, base = BASE_PATH) => {
	let pathname;
	try {
		pathname = new URL(url, 'https://example.invalid').pathname;
	} catch {
		return '';
	}
	if (base && (pathname === base || pathname.startsWith(`${base}/`))) {
		pathname = pathname.slice(base.length);
	}
	return pathname.replace(/^\/+/, '').replace(/\/$/, '');
};

if (!existsSync(BUILD_DIR)) {
	console.error(`No build directory at "${BUILD_DIR}" — run npm run build first.`);
	process.exit(1);
}

/** Every .html file in the build, as paths relative to the build root. */
const htmlFiles = [];
(function walk(dir) {
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) {
			if (entry !== '_app') walk(full);
		} else if (entry.endsWith('.html')) {
			htmlFiles.push(full);
		}
	}
})(BUILD_DIR);

console.log(`Checking ${htmlFiles.length} pages in ${BUILD_DIR}/`);

// --- 1. no page ships an empty body -----------------------------------------
// 404.html is the SPA shell and is empty by design.
const SHELL_PAGES = new Set(['404.html']);

/**
 * The routes kept out of the index, read from the module that owns the list rather
 * than copied here (BETA-CHECKLIST-v8 § 4.1). A second copy is a second thing to
 * update, and the symptom of forgetting is a green run.
 *
 * Deliberately NOT treated like 404.html. Excusing a hidden page from every check
 * because it has no canonical is two lines cheaper and wrong: the page testers
 * actually use would become the least covered one in the build (§ 5.5).
 */
const HIDDEN_ROUTES = (() => {
	const hiddenJson = JSON.parse(readFileSync('src/lib/i18n/hidden-routes.json', 'utf-8'));
	const source = readFileSync('src/lib/config.ts', 'utf-8');
	const list = source.match(/HIDDEN_ROUTES\s*=\s*\[([^\]]*)\]/)?.[1] ?? '';
	const routes = list
		.split(',')
		.map((item) => item.trim())
		.filter(Boolean)
		.map((item) => {
			const lit = item.match(/^['"]([^'"]+)['"]$/);
			if (lit) return lit[1];
			const tpl = item.match(/^`\/\$\{hiddenRoutes\.(\w+)\}`$/);
			if (tpl && typeof hiddenJson[tpl[1]] === 'string') return `/${hiddenJson[tpl[1]]}`;
			console.error(`Unsupported HIDDEN_ROUTES entry in src/lib/config.ts: ${item}`);
			process.exit(1);
		});
	if (routes.length === 0) {
		console.error('HIDDEN_ROUTES could not be read from src/lib/config.ts — this check is dead.');
		process.exit(1);
	}
	return routes;
})();

/** `apply/form` and `uk/apply/form` are separate files; both are the same hidden route. */
const isHiddenPage = (rel) =>
	HIDDEN_ROUTES.some((route) => {
		const tail = `${route.replace(/^\//, '')}.html`;
		return rel === tail || rel.endsWith(`/${tail}`);
	});

for (const file of htmlFiles) {
	const rel = relative(BUILD_DIR, file).split(sep).join('/');
	if (SHELL_PAGES.has(rel)) continue;

	const html = readFileSync(file, 'utf-8');
	const body = html.slice(html.indexOf('<body'), html.lastIndexOf('</body>'));
	const text = body
		.replace(/<script[\s\S]*?<\/script>/g, '')
		.replace(/<[^>]+>/g, '')
		.trim();

	if (text.length < 200) {
		fail(`${rel}: body has only ${text.length} characters of text — page rendered empty`);
	}
}

// --- 2. the prerender placeholder host never reaches the output --------------
for (const file of htmlFiles) {
	const html = readFileSync(file, 'utf-8');
	if (html.includes('sveltekit-prerender')) {
		fail(`${relative(BUILD_DIR, file)}: contains the prerender placeholder host`);
	}
}

// --- 3. every page carries exactly one absolute canonical -------------------
for (const file of htmlFiles) {
	const rel = relative(BUILD_DIR, file).split(sep).join('/');
	if (SHELL_PAGES.has(rel) || isHiddenPage(rel)) continue;

	const html = readFileSync(file, 'utf-8');
	const canonicals = [...html.matchAll(/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/g)].map(
		(m) => m[1]
	);

	if (canonicals.length !== 1) {
		fail(`${rel}: expected 1 canonical, found ${canonicals.length}`);
	} else if (!/^https?:\/\//.test(canonicals[0]) || canonicals[0].includes('..')) {
		fail(`${rel}: canonical is not an absolute URL — "${canonicals[0]}"`);
	}
}

// --- 4. absolute URLs in meta tags are really absolute ----------------------
for (const file of htmlFiles) {
	const html = readFileSync(file, 'utf-8');
	for (const [, prop, value] of html.matchAll(
		/<meta[^>]+property="(og:url|og:image)"[^>]+content="([^"]*)"/g
	)) {
		if (!/^https?:\/\//.test(value) || value.includes('/../')) {
			fail(`${relative(BUILD_DIR, file)}: ${prop} is not absolute — "${value}"`);
		}
	}
}

// --- 4A. every absolute URL names the host in lower case ---------------------
//
// The host of a URL is case-insensitive, its path is not (RFC 3986 § 3.2.2, § 6.2.2.1),
// so a capitalised host is not a 404 — which is exactly why it needs a gate. Nothing
// breaks and nothing complains; the site simply advertises itself under a spelling
// that appears nowhere else. Search Console and any tool that treats a URL as an
// opaque string then sees two sites where there is one.
//
// This is not hypothetical here. The deploy workflow derives the origin from
// `github.repository_owner`, and GitHub returns it as the owner typed it — `Alik532UA`.
// It was invisible until now for the wrong reason: the artefact that shipped came from
// Playwright's own build, which used the lower-case default in `vite.config.ts` and
// threw away the workflow's value along with the base path. Fixing that (a135ea1)
// un-masked this, so the gate and the fix arrive together.
//
// Scoped to the host on purpose. The path stays case-sensitive, and SEO-v8 § 1.5 is
// about exactly that: a slug whose case differs from the file is a 404 on Linux.
{
	const absoluteUrl = /https?:\/\/[^"'\s<>]+/g;
	const files = [...htmlFiles, join(BUILD_DIR, 'sitemap.xml'), join(BUILD_DIR, 'robots.txt')];

	for (const file of files) {
		if (!existsSync(file)) continue;
		const text = readFileSync(file, 'utf-8');
		const offenders = new Set();

		for (const [url] of text.matchAll(absoluteUrl)) {
			const host = url.replace(/^https?:\/\//, '').split(/[/?#]/)[0];
			if (host !== host.toLowerCase()) offenders.add(host);
		}

		for (const host of offenders) {
			fail(`${relative(BUILD_DIR, file)}: host is not lower case — "${host}"`);
		}
	}
}

// --- 4B. every page Lighthouse is told to measure exists ---------------------
//
// `lighthouserc.cjs` now names its pages instead of letting lhci discover them, and a
// named path that does not exist is worse than a missing budget: lhci's static server
// answers 404, Lighthouse scores the 404, and the step goes red with no defect behind
// it. Checked here because only this script knows what `build/` actually contains.
//
// The list is READ FROM THE REAL CONFIG, not copied. A copy is how the four other
// duplicated lists in this project started, and PROJECT-CONTEXT.md § 4.22 is about
// exactly that.
//
// `404.html` is called out separately because it is not a missing file but the wrong
// KIND of file: the SPA fallback shell, empty `<body>` plus base-prefixed absolute
// script paths. Served at the root by lhci those paths 404, nothing paints, and the
// whole Lighthouse run dies on `NO_FCP`. It was on the autodiscovered sample for
// weeks and only surfaced once the deploy build stopped being overwritten.
{
	const config = createRequire(import.meta.url)(join(process.cwd(), 'lighthouserc.cjs'));
	const urls = config?.ci?.collect?.url ?? [];

	if (urls.length === 0) {
		fail('lighthouserc.cjs names no pages — autodiscovery would pick 404.html again');
	}

	for (const url of urls) {
		/*
		 * The URLs are now full addresses against the preview server, carrying the base
		 * and no `.html` — the shape the site is actually served at. Turning one back
		 * into a file therefore means taking the base off and putting the extension on,
		 * which is exactly what the server does in the other direction.
		 */
		const pathname = new URL(url, `http://localhost`).pathname;
		const inside =
			BASE_PATH && (pathname === BASE_PATH || pathname.startsWith(`${BASE_PATH}/`))
				? pathname.slice(BASE_PATH.length)
				: pathname;
		const rel = inside.replace(/^\/+/, '').replace(/\/$/, '');

		if (rel === '404' || rel === '404.html') {
			fail(
				'lighthouserc.cjs measures 404.html — the SPA shell has an empty body by design, ' +
					'and Lighthouse fails the whole run with NO_FCP'
			);
			continue;
		}

		// `/` is the base itself, answered by index.html.
		const file = rel === '' ? 'index.html' : `${rel}.html`;
		if (!existsSync(join(BUILD_DIR, ...file.split('/')))) {
			fail(`lighthouserc.cjs measures "${url}", and ${file} is not in the build`);
		}
	}
}

// --- 4C. no address of ours is one the server would redirect -----------------
//
// § 4A is about a URL that is spelled wrong. This is about one that is spelled
// right and still is not the address the server serves — the distinction being
// that a redirect looks like success to everything except the crawler reading it.
//
// A static host answers a DIRECTORY URL without the trailing slash with a 301 to
// the one that has it, and answers a FILE URL with a trailing slash with a 404.
// Neither shows up in `build/`: both paths resolve to the same bytes here, and
// every check in this file resolves a URL by taking the slash off first.
//
// This is not hypothetical. `absoluteLocale()` guarded the trailing slash by
// comparing the URL against the ORIGIN, which is the whole address only when
// `BASE_PATH` is empty — i.e. never in production. The deployed site therefore
// named `https://alik532ua.github.io/adoptananimal` as its own canonical, its
// `og:url`, its `x-default`, its `hreflang="en"` on all four language home pages
// and its sitemap entry with priority 1.0. That URL answers 301. Sweeping all 220
// live `<loc>` values found exactly one non-200, and it was this one.
//
// Only OUR addresses are judged: a URL under the base path, or — when no base is
// configured — one on the same host as the home page's canonical. Neighbouring
// sites share this origin under their own prefixes, and their trailing slashes are
// their business. A path that names nothing in `build/` is left alone too; § 5 and
// § 8 own that, and guessing here would turn one defect into two reports.
{
	const homeCanonical =
		readFileSync(join(BUILD_DIR, 'index.html'), 'utf-8').match(
			/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/
		)?.[1] ?? '';
	let ownHost = '';
	try {
		ownHost = new URL(homeCanonical).host;
	} catch {
		fail('index.html has no usable canonical — the redirect check has no host to compare against');
	}

	const isFile = (p) => existsSync(p) && statSync(p).isFile();
	const isDir = (p) => existsSync(p) && statSync(p).isDirectory();
	const files = [
		...htmlFiles,
		join(BUILD_DIR, 'sitemap.xml'),
		join(BUILD_DIR, 'robots.txt'),
		join(BUILD_DIR, 'llms.txt')
	];

	for (const file of files) {
		if (!existsSync(file) || !ownHost) continue;
		const rel = relative(BUILD_DIR, file).split(sep).join('/');
		const offenders = new Set();

		for (const [raw] of readFileSync(file, 'utf-8').matchAll(/https?:\/\/[^"'\s<>)]+/g)) {
			let url;
			try {
				url = new URL(raw);
			} catch {
				continue;
			}
			if (url.host !== ownHost) continue;

			const path = url.pathname;
			if (BASE_PATH && path !== BASE_PATH && !path.startsWith(`${BASE_PATH}/`)) continue;

			const inside = BASE_PATH ? path.slice(BASE_PATH.length) : path;
			const target = inside.replace(/^\/+/, '').replace(/\/$/, '');
			const slashed = inside.endsWith('/');

			// The build root. `index.html` answers it, and only with the slash.
			if (target === '') {
				if (!slashed) offenders.add(`${raw} — the site root is a directory and 301s without "/"`);
				continue;
			}

			const asPage = isFile(join(BUILD_DIR, `${target}.html`));
			const asAsset = isFile(join(BUILD_DIR, ...target.split('/')));
			const asIndex = isFile(join(BUILD_DIR, ...target.split('/'), 'index.html'));

			if (asPage || asAsset) {
				if (slashed) offenders.add(`${raw} — names a file, and a file URL 404s with "/"`);
			} else if (asIndex || isDir(join(BUILD_DIR, ...target.split('/')))) {
				if (!slashed) offenders.add(`${raw} — names a directory and 301s without "/"`);
			}
		}

		for (const offender of offenders) fail(`${rel}: ${offender}`);
	}
}

// --- 4D. one image per page carries the priority hint, not several -----------
//
// PERFORMANCE-v8 § 3.1: `fetchpriority="high"` on more than one image means none
// of them is prioritised — the browser is told everything is first. Counted here
// rather than in the sources because "how many are on a page" is not a property of
// any single component: the listing pages get theirs from the first card, the
// detail page from its own hero, and a layout that ever grew one would collide with
// both without either file changing.
//
// A page with NONE is not reported. The rule is about spending the hint twice, and
// several pages here legitimately have no hero at all — an empty favourites page is
// a heading and two buttons. Naming the pages that must have one would mean a list
// of paths in this file, which is the drift PROJECT-CONTEXT § 4.22 is about.
for (const file of htmlFiles) {
	const rel = relative(BUILD_DIR, file).split(sep).join('/');
	if (SHELL_PAGES.has(rel)) continue;

	const hints = readFileSync(file, 'utf-8').match(/fetchpriority="high"/g) ?? [];
	if (hints.length > 1) {
		fail(`${rel}: ${hints.length} images carry fetchpriority="high" — the hint is spent twice`);
	}
}

// --- 4E. the tab that was open before the deploy can ask what version this is --
//
// VERSIONING-v9 § 4.5 (`VER-OPEN-TAB-SURVIVES`). Every build renames the chunks by
// content hash, so a tab opened BEFORE a deploy holds a list of addresses the
// server no longer has: the first navigation asks for
// `_app/immutable/nodes/3.Dxzs2ghZ.js`, gets a 404, and a page that worked a moment
// ago renders "Internal Error".
//
// SvelteKit already recovers from this, and it was measured rather than read
// (2026-09-11, two real builds and a static server whose directory was swapped
// under an open tab): the 404 is followed by a request for `_app/version.json`,
// and because the stamp differs the runtime does a FULL page navigation instead of
// raising an error. The reader lands on a working page. `src/stale-build.test.ts`
// carries the sequence and the rest of the reasoning.
//
// The whole recovery hangs on that one file being served. Without it the version
// check is itself a 404, `updated.check()` answers "same version", and the runtime
// goes back to rendering the error. Nothing else in this repository would notice:
// the file is emitted by the adapter, so its absence means something changed in the
// build, not in the sources — which is exactly the kind of thing a gate over
// `build/` exists for.
const versionFile = join(BUILD_DIR, '_app', 'version.json');
if (!existsSync(versionFile)) {
	fail(
		'_app/version.json is missing — a tab open across a deploy cannot tell that the ' +
			'build changed, and gets an error page instead of a reload (VERSIONING § 4.5)'
	);
} else {
	const stamp = JSON.parse(readFileSync(versionFile, 'utf-8')).version;
	if (typeof stamp !== 'string' || stamp === '') {
		fail(`_app/version.json carries no usable build stamp: ${JSON.stringify(stamp)}`);
	}
}

// --- 4F. an ItemList says as many items as the page actually shows -----------
//
// SEO-v9 § 3.1 and § 7: structured data that describes something the page does not
// contain is a violation of Google's rules rather than an optimisation, and a model
// quotes structured data MORE readily than the prose beside it — so a stale
// `numberOfItems` does not merely go unnoticed, it is the number that ends up in the
// answer.
//
// The failure this guards is not a typo. The listing pages build their ItemList from
// the same `$derived` array they render, so the two agree by construction TODAY. The
// day someone paginates the grid, or renders `animalService.cats` in the markup while
// the list still reads `filteredCats`, they part company silently — both halves keep
// looking right in their own file, which is the same shape as § 4.4's two owners.
//
// Counted from `build/`, because "how many cards are on the page" is not a property
// of either file on its own.
for (const file of htmlFiles) {
	const rel = relative(BUILD_DIR, file).split(sep).join('/');
	const html = readFileSync(file, 'utf-8');

	for (const [, payload] of html.matchAll(
		/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g
	)) {
		let data;
		try {
			data = JSON.parse(payload);
		} catch (error) {
			fail(`${rel}: JSON-LD does not parse — ${error.message}`);
			continue;
		}
		if (data['@type'] !== 'ItemList') continue;

		const listed = Array.isArray(data.itemListElement) ? data.itemListElement.length : 0;
		if (data.numberOfItems !== listed) {
			fail(`${rel}: ItemList says numberOfItems ${data.numberOfItems} over ${listed} entries`);
		}

		// One card per animal, and the locator carries the slug — the same one the
		// ListItem URL ends with, so the two counts are of the same thing.
		const cards = new Set(
			[...html.matchAll(/data-testid="animal-card-([^"]+?)-card"/g)].map((m) => m[1])
		);
		if (cards.size !== listed) {
			fail(
				`${rel}: ItemList names ${listed} animals, the page draws ${cards.size} cards — ` +
					'structured data must match what is on the page (SEO § 3.1)'
			);
		}
	}
}

// --- 4G. no two indexed pages offer the same snippet ------------------------
//
// SEO-v9 § 4.1: the description is unique per page, and an empty one beats a copied
// one. Google picks a single page for a snippet it has seen before, so two pages
// with the same one are two pages competing to be the other's duplicate.
//
// Indexed pages only. The hidden ones legitimately share: `apply/form` carries the
// same title as `apply` because it is the same form, and the beta checklist is one
// page in English for every language but Ukrainian, by design (`data/beta/ui.ts`).
// Neither is in the index or in the sitemap, so neither competes with anything.
//
// The ledger below is a ratchet, like `KNOWN_OVERSIZE` in `structure.test.ts`: an
// entry is a debt with a named cause, and the list is meant to shrink. Compared by
// equality rather than by "at most N", so a pair that goes away has to be struck out
// here too and a new pair cannot hide behind an old allowance.
const KNOWN_DUPLICATE_DESCRIPTIONS = [
	/*
	 * Two different animals called BLACK — a cat and a dog — and only in Ukrainian.
	 *
	 * The snippet is built from the animal's own first sentence. English, German and
	 * Dutch all name the species there ("I am a mixed breed cat" / "Mischlingshund"),
	 * so those six pages differ. The Ukrainian line says «я — метис» with no species,
	 * and 36 of the 50 records are written the same way — the collision only surfaces
	 * where two animals share a name.
	 *
	 * Left as it is on purpose: the fix is a sentence in the shelter's own text about
	 * two specific animals, and rewriting authored content is the owner's call, not an
	 * audit's. The alternative — putting the species into the `meta.animal.description`
	 * template — changes the snippet of all 200 animal pages in four languages to
	 * repair two.
	 */
	['uk/adopt/cat/black.html', 'uk/adopt/dog/black-dog.html']
];

{
	/** page → its head, for pages that are in the index. */
	const indexed = new Map();
	for (const file of htmlFiles) {
		const rel = relative(BUILD_DIR, file).split(sep).join('/');
		const head = readFileSync(file, 'utf-8').split('</head>')[0];
		if (/rel="canonical"/.test(head)) indexed.set(rel, head);
	}

	/** @param {RegExp} pattern @returns {string[][]} groups of pages sharing a value */
	const collisions = (pattern) => {
		const byValue = new Map();
		for (const [rel, head] of indexed) {
			const value = head.match(pattern)?.[1];
			if (!value) continue;
			if (!byValue.has(value)) byValue.set(value, []);
			byValue.get(value).push(rel);
		}
		return [...byValue.values()].filter((pages) => pages.length > 1);
	};

	for (const pages of collisions(/<title>([\s\S]*?)<\/title>/)) {
		fail(`same <title> on ${pages.join(', ')} — a title belongs to one page (SEO § 4.1)`);
	}

	const found = collisions(/<meta[^>]+name="description"[^>]+content="([^"]*)"/)
		.map((pages) => [...pages].sort())
		.sort((a, b) => a[0].localeCompare(b[0]));
	const known = KNOWN_DUPLICATE_DESCRIPTIONS.map((pages) => [...pages].sort()).sort((a, b) =>
		a[0].localeCompare(b[0])
	);

	if (JSON.stringify(found) !== JSON.stringify(known)) {
		fail(
			'the list of pages sharing a description has changed — update ' +
				`KNOWN_DUPLICATE_DESCRIPTIONS in this file.\n      now:   ${JSON.stringify(found)}\n` +
				`      known: ${JSON.stringify(known)}`
		);
	}
}

// --- 5. the sitemap lists pages that were actually generated ----------------
const sitemapPath = join(BUILD_DIR, 'sitemap.xml');
if (!existsSync(sitemapPath)) {
	fail('sitemap.xml was not generated');
} else {
	const sitemap = readFileSync(sitemapPath, 'utf-8');
	const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

	if (locs.length === 0) fail('sitemap.xml lists no URLs');

	const generated = new Set(
		htmlFiles.map((f) =>
			relative(BUILD_DIR, f)
				.split(sep)
				.join('/')
				.replace(/\.html$/, '')
		)
	);

	const keyOf = (loc, base) => buildPath(loc, base) || 'index';

	// A base the script was not told about makes every URL-derived path wrong at the
	// same time — 388 lines that are one misconfiguration. This is not a guess: it
	// counts how many sitemap entries resolve with the base taken off versus left on,
	// and only speaks up when removing it is measurably the explanation.
	if (!BASE_PATH && locs.length > 0) {
		const resolved = (base) => locs.filter((loc) => generated.has(keyOf(loc, base))).length;
		const segments = [...new Set(locs.map((loc) => new URL(loc).pathname.split('/')[1] ?? ''))];
		const candidate = segments.length === 1 && segments[0] ? `/${segments[0]}` : '';

		if (candidate && resolved(candidate) > resolved('')) {
			console.error(
				`Every sitemap URL sits under "${candidate}", and ${resolved(candidate)} of ${locs.length} ` +
					`entries resolve once that prefix comes off — against ${resolved('')} with it left on.\n` +
					`The site is served from a base path and BASE_PATH was not passed to this script, so ` +
					`every path it derives from a URL is measured against the wrong root.\n` +
					`Pass the same BASE_PATH the build used.`
			);
			process.exit(1);
		}
	}

	for (const loc of locs) {
		const key = keyOf(loc, BASE_PATH);
		// Case-sensitive: a slug whose case differs from the file is a 404 on Linux.
		if (!generated.has(key)) {
			fail(`sitemap lists ${loc}, but ${key}.html was not generated`);
		}
		// And the other direction: the file that invites the crawler must not name a
		// page the same build tells it to ignore (BETA-CHECKLIST-v8 § 5.5).
		if (isHiddenPage(`${key}.html`)) {
			fail(`sitemap lists ${loc}, which is in HIDDEN_ROUTES`);
		}
	}
}

// --- 6. GitHub Pages needs 404.html, not index.html, as the SPA fallback -----
if (!existsSync(join(BUILD_DIR, '404.html'))) {
	fail('404.html is missing — GitHub Pages serves it for unknown paths');
}

// --- 7. every page is rendered in the language its URL claims ----------------
// Prerendering runs all pages in one process, so a module singleton holding the
// language leaks it into the next page. That produced a Ukrainian page with Dutch
// chrome, and nothing in the source looked wrong.
const LOCALES = ['en', 'uk', 'de', 'nl'];
const PREFIXED = LOCALES.filter((l) => l !== 'en');

const localeOfPath = (rel) => {
	const first = rel.split('/')[0];
	return PREFIXED.includes(first) || PREFIXED.includes(first.replace(/\.html$/, ''))
		? first.replace(/\.html$/, '')
		: 'en';
};

for (const file of htmlFiles) {
	const rel = relative(BUILD_DIR, file).split(sep).join('/');
	if (SHELL_PAGES.has(rel)) continue;

	const html = readFileSync(file, 'utf-8');
	const expected = localeOfPath(rel);

	const lang = html.match(/<html[^>]+lang="([^"]*)"/)?.[1];
	if (lang !== expected) {
		fail(`${rel}: <html lang="${lang}"> but the URL says "${expected}"`);
	}

	// A hidden route declares the opposite of an indexed one, and both halves of that
	// promise are checked separately (BETA-CHECKLIST-v8 § 5.5). `noindex` alone with a
	// canonical still invites the crawler; a canonical alone without `noindex` is the
	// page competing with the ones visitors came for.
	if (isHiddenPage(rel)) {
		if (!/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/.test(html)) {
			fail(`${rel}: hidden route without noindex`);
		}
		if (/rel="canonical"/.test(html)) fail(`${rel}: hidden route carries a canonical`);
		if (/rel="alternate"[^>]+hreflang=/.test(html)) fail(`${rel}: hidden route carries hreflang`);
		continue;
	}

	if (/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/.test(html)) {
		fail(`${rel}: noindex on a page that is not in HIDDEN_ROUTES`);
	}

	// The canonical must name this page's own language, not a neighbour's.
	// Through buildPath, or the base segment reads as the language segment: every
	// prefixed page then looks English. Same misconfiguration, second half.
	const canonical = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/)?.[1] ?? '';
	const canonicalLocale = localeOfPath(buildPath(canonical));
	if (canonicalLocale !== expected) {
		fail(`${rel}: canonical points at the "${canonicalLocale}" version, expected "${expected}"`);
	}

	// One alternate per language plus x-default, so a crawler that finds one
	// translation knows the others exist instead of calling them duplicates.
	const alternates = [...html.matchAll(/<link[^>]+rel="alternate"[^>]+hreflang="([^"]*)"/g)].map(
		(m) => m[1]
	);
	const missing = [...LOCALES, 'x-default'].filter((l) => !alternates.includes(l));
	if (missing.length > 0) {
		fail(`${rel}: missing hreflang alternates: ${missing.join(', ')}`);
	}
}

// --- 7A. a hidden route exists in every language and is disallowed -----------
// The other half of § 5.5: § 7 above proves the pages it finds are hidden properly,
// this proves they were generated at all. An entries() that stopped emitting the
// language variants, or a route that was deleted outright, leaves § 7 with nothing to
// look at and therefore nothing to say.
for (const route of HIDDEN_ROUTES) {
	// The slug is typed by hand and a Cyrillic homoglyph in it gives an address that
	// looks right and never matches (§ 4.2).
	if (/[^\x20-\x7E]/.test(route)) {
		fail(`hidden route "${route}" is not ASCII — a homoglyph here is invisible in a diff`);
	}

	const tail = `${route.replace(/^\//, '')}.html`;
	for (const locale of ['', ...PREFIXED]) {
		const expected = locale ? `${locale}/${tail}` : tail;
		if (!existsSync(join(BUILD_DIR, ...expected.split('/')))) {
			fail(`hidden route ${expected} was not generated — testers would get a 404`);
		}
	}
}

/*
 * ПЕРЕВІРЯЄТЬСЯ ПРОТИЛЕЖНЕ: прихованої сторінки в `robots.txt` бути НЕ мусить
 * (BETA-CHECKLIST § 4.0, `BETA-NOINDEX-OVER-DISALLOW`).
 *
 * Доти цей блок вимагав `Disallow` на кожну мовну адресу кожного прихованого
 * маршруту — і це було неправильно рівно навпаки. `Disallow` забороняє
 * ЗАВАНТАЖЕННЯ: краулер, який його виконав, сторінку не читає, отже `noindex`
 * у ній не читає теж, ніколи. Дві вимоги, які стояли поруч як набір
 * (`noindex` + `Disallow`), разом давали гірший результат, ніж кожна окремо:
 * адреса, на яку хтось послався ззовні, лягала в індекс голим URL, і прибрати
 * його було нічим — прибирає рівно той тег, до якого краулер не дійшов.
 *
 * Тому тепер гейт стереже ВІДСУТНІСТЬ рядка. Повернути його «для надійності»
 * легко й непомітно — саме тому перевірка лишається тут, а не зникає разом із
 * вимогою.
 */
{
	const robotsPath = join(BUILD_DIR, 'robots.txt');
	if (!existsSync(robotsPath)) {
		fail('robots.txt was not generated');
	} else {
		const robots = readFileSync(robotsPath, 'utf-8');
		const disallowed = [...robots.matchAll(/^\s*Disallow:\s*(\S+)/gm)].map((m) => m[1]);
		for (const route of HIDDEN_ROUTES) {
			const blocked = disallowed.filter((rule) => rule !== '/' && rule.includes(route));
			if (blocked.length > 0) {
				fail(
					`robots.txt disallows ${route} — the crawler then never fetches the page, ` +
						'never reads its noindex, and an external link puts a bare URL in the index'
				);
			}
		}
	}
}

// --- 8. internal links and assets are base-absolute and point at real files ---
//
// This replaces svelte/no-navigation-without-resolve, which the project turns off
// because it routes through withBase() rather than SvelteKit's typed resolve().
//
// **The rule used to be the other way round, and that was the defect.** It required
// every internal URL to be RELATIVE and failed the build on a root-absolute one, on
// the reasoning that an absolute path bypasses the base. True of `/images/x` — and
// false of `/adoptananimal/images/x`, which is the base spelled out.
//
// A relative URL is only valid for the address the document was served at, and this
// is a single-page app: the header and footer are never re-created, so their
// attributes keep whatever the prerendered page put there while the address
// underneath changes. `../images/logo/…` on /adopt/cat became a request for
// /adoptananimal/adopt/images/logo/… on /adopt/cat/cucumber — 27 broken images in
// the chrome, and a reload "fixed" it. `paths.relative: false` in svelte.config.js
// ends that, and this check now states the invariant that keeps it ended.
//
// What is still checked, and it is the half that mattered: a root-absolute URL that
// does NOT carry the base is the original 404-on-a-project-site bug. That half only
// has teeth when the script is told the base — with `BASE_PATH` empty every path is
// trivially "under" it. Same shape as § 4C: the deploy configuration is the one this
// cannot exercise locally, so CI is where it counts.
const EXTERNAL = /^(https?:|mailto:|tel:|data:|#|\/\/|\?)/;

for (const file of htmlFiles) {
	const rel = relative(BUILD_DIR, file).split(sep).join('/');
	if (SHELL_PAGES.has(rel)) continue;

	const html = readFileSync(file, 'utf-8');

	for (const [, attr, value] of html.matchAll(/\s(href|src)="([^"]*)"/g)) {
		if (value === '' || EXTERNAL.test(value)) continue;

		const [target] = value.split(/[?#]/);
		if (target === '') continue;

		if (!target.startsWith('/')) {
			fail(
				`${rel}: ${attr}="${value}" is relative — it resolves against whatever address ` +
					'the page is at, and the header and footer outlive navigation'
			);
			continue;
		}

		if (BASE_PATH && target !== BASE_PATH && !target.startsWith(`${BASE_PATH}/`)) {
			fail(`${rel}: ${attr}="${value}" is root-absolute and misses the base "${BASE_PATH}"`);
			continue;
		}

		// The build directory IS the base, so what is left after it is the path inside.
		const inside = target.slice(BASE_PATH.length).replace(/^\/+/, '');
		if (inside === '') continue;

		const candidates = [
			join(BUILD_DIR, inside),
			join(BUILD_DIR, `${inside}.html`),
			join(BUILD_DIR, inside, 'index.html')
		];
		if (!candidates.some((c) => existsSync(c))) {
			fail(`${rel}: ${attr}="${value}" points at a file that was not generated`);
		}
	}
}

// --- 10. the standard backdrop-filter survives minification --------------------
// The source writes the prefixed property first and the standard one second. A
// minifier that treats the pair as duplicates keeps the last, and this project once
// shipped with only -webkit-backdrop-filter — which Chromium does not implement, so
// every glass surface rendered with no blur at all. Nothing in src/ looked wrong.
{
	const cssFiles = [];
	(function walkCss(dir) {
		for (const entry of readdirSync(dir)) {
			const full = join(dir, entry);
			if (statSync(full).isDirectory()) walkCss(full);
			else if (entry.endsWith('.css')) cssFiles.push(full);
		}
	})(BUILD_DIR);

	for (const file of cssFiles) {
		const css = readFileSync(file, 'utf-8');
		const prefixed = (css.match(/-webkit-backdrop-filter\s*:/g) ?? []).length;
		const standard = (css.match(/(?<!-)backdrop-filter\s*:/g) ?? []).length;

		if (prefixed > standard) {
			fail(
				`${relative(BUILD_DIR, file)}: ${prefixed} prefixed backdrop-filter declarations ` +
					`but only ${standard} standard ones — the blur will not render`
			);
		}
	}
}

// --- 9. every local file a page asks for is in the build, spelled the same way ---
//
// Two defects in one pass, and the second is the reason this is not `existsSync`.
//
// ABSENT: a page references an image, stylesheet or script that the build did not
// produce. Nothing here fails — the page renders, the asset 404s, and whoever
// looks sees a missing photo rather than a broken build.
//
// CASE: the file is there under a different spelling. On this machine that is not
// a defect at all: Windows resolves `Bg-Dark.webp` and `bg-dark.webp` to the same
// file, so a local build, a local preview and `existsSync` all agree the page is
// fine. GitHub Pages serves from Linux and answers 404. This project has already
// paid for that asymmetry once, in `prerender.entries`, and the fix there was the
// same one as here: compare against the real directory listing instead of asking
// the filesystem whether a path "exists" (AI-AGENT-PITFALLS-v8 § 1.1).
//
// Which is why the inventory below is built by walking the tree and keeping the
// names verbatim, and `_app` is walked too — that is where every hashed asset
// lives, and `htmlFiles` above deliberately skips it.
{
	const onDisk = new Set();
	(function walk(dir) {
		for (const entry of readdirSync(dir)) {
			const full = join(dir, entry);
			if (statSync(full).isDirectory()) walk(full);
			else onDisk.add(relative(BUILD_DIR, full).split(sep).join('/'));
		}
	})(BUILD_DIR);

	// A reference worth resolving: same-origin, and naming a file rather than a
	// route. Routes are prerendered to `foo.html` and answered by the host without
	// the suffix, so treating them as files would report every link in the site.
	const LOCAL_FILE = /\.[a-z0-9]{2,5}$/i;

	const lowered = new Map();
	for (const file of onDisk) lowered.set(file.toLowerCase(), file);

	let htmlRefs = 0;
	let cssRefs = 0;

	/** Resolve one reference against the file that made it, and report if it misses. */
	const resolve = (url, fromRel) => {
		if (/^(?:[a-z]+:|\/\/|#)/i.test(url)) return false;
		const clean = url.split(/[?#]/)[0];
		if (!LOCAL_FILE.test(clean)) return false;

		// Absolute URLs carry the base; relative ones resolve against the referrer.
		const target = clean.startsWith('/')
			? buildPath(clean)
			: buildPath(`/${join(fromRel, '..', clean).split(sep).join('/')}`, '');
		if (!target) return false;

		if (!onDisk.has(target)) {
			const sameName = lowered.get(target.toLowerCase());
			fail(
				sameName
					? `${fromRel}: references "${clean}" but the build holds "${sameName}" — a 404 on Linux, not here`
					: `${fromRel}: references "${clean}", which the build does not contain`
			);
		}
		return true;
	};

	for (const file of htmlFiles) {
		const rel = relative(BUILD_DIR, file).split(sep).join('/');
		const html = readFileSync(file, 'utf-8');
		for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
			if (resolve(url, rel)) htmlRefs++;
		}
	}

	// Stylesheets too, and that is not thoroughness for its own sake. The first
	// reverse experiment for this section renamed a background `.webp` and the
	// check stayed green: the four theme backgrounds are named in CSS `url()`, not
	// in any `src`, so scanning HTML alone looked past them entirely. Every theme
	// on the site depends on those four files.
	for (const cssFile of [...onDisk].filter((f) => f.endsWith('.css'))) {
		const css = readFileSync(join(BUILD_DIR, cssFile), 'utf-8');
		for (const [, url] of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
			if (resolve(url, cssFile)) cssRefs++;
		}
	}

	// Canary, one per corpus. A regex that stops matching, or a `buildPath` that
	// returns '' for every URL, would leave this section reporting a clean build
	// after checking nothing — and the CSS half is the half that was silently empty.
	if (htmlRefs < htmlFiles.length) {
		fail(
			`asset check resolved only ${htmlRefs} references across ${htmlFiles.length} pages — ` +
				'it is measuring nothing, not finding nothing'
		);
	}
	if (cssRefs === 0) {
		fail(
			'asset check found no url() references in any stylesheet — the CSS half is measuring nothing'
		);
	}
}

// --- 10. no page carries an inline event handler ----------------------------
//
// SECURITY-v8 § 6.3.2. The policy this site ships covers its inline <script> with a
// hash (§ 6.3) and refuses everything else. Handler ATTRIBUTES are the one thing a
// hash can never cover, and the browser says so in as many words:
//
//   Executing inline event handler violates the following Content Security Policy
//   directive 'script-src 'self' …'. … Note that hashes do not apply to event
//   handlers … The action has been blocked.
//
// Nobody writes these attributes: Svelte 5 emits `onerror="this.__e=event"` during
// SSR onto any element whose source carries an event prop, so that an event fired
// before hydration can be replayed instead of lost. Measured 2026-09-02, this build
// held 600 of them across 229 pages — fifty on the home page — every one of them
// dead on arrival, and with them the fallback glyph for a photo that fails early.
//
// Checked here and only here: in `src/` these attributes do not exist by definition.
//
// A named list rather than /\bon[a-z]+=/, which also matches `only=`, `once=` and
// every future attribute with "on" inside it.
{
	const HANDLERS = [
		'onload',
		'onerror',
		'onclick',
		'onchange',
		'oninput',
		'onsubmit',
		'onfocus',
		'onblur',
		'ontoggle',
		'onanimationend'
	];
	const ATTR = new RegExp(`\\s(?:${HANDLERS.join('|')})\\s*=\\s*["'][^"']*["']`, 'gi');

	let scanned = 0;

	for (const file of htmlFiles) {
		const html = readFileSync(file, 'utf-8');
		scanned++;
		const found = [...html.matchAll(ATTR)].map((m) => m[0].trim());
		if (found.length > 0) {
			const shown = [...new Set(found)].slice(0, 3).join(', ');
			fail(
				`${relative(BUILD_DIR, file).split(sep).join('/')}: ${found.length} inline event ` +
					`handler(s) the policy will block — ${shown}`
			);
		}
	}

	// Canary. Zero pages read means the walk found nothing, not that the build is
	// clean, and this section would then report a clean build forever.
	if (scanned === 0) {
		fail('inline-handler check read no pages at all — it is measuring nothing');
	}
}

// ---------------------------------------------------------------------------
// SEO-v8 § 7.5 — артефакти AI-пошуку (llms.txt і групи robots.txt).
//
// Розбір живе в `check-geo`, бо він робить власний парсер `robots.txt`:
// краулер, що збігся з іменованою групою, ігнорує `User-agent: *` цілком, тож
// пропущений там `Disallow` не «наслідується», а ВІДКРИВАЄ шлях саме цьому
// боту. У кількох майже однакових блоках очима така дірка не видно.
for (const msg of checkGeo(BUILD_DIR)) fail(msg);

if (failures.length > 0) {
	console.error(`\n${failures.length} problem(s) in the build:\n`);
	for (const f of failures) console.error(`  - ${f}`);
	process.exit(1);
}

console.log(`Build looks good: ${htmlFiles.length} pages, canonical and sitemap consistent.`);
