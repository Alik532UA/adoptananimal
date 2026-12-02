import type { Handle } from '@sveltejs/kit/hooks';
import { resolve } from '$app/paths';
import { HTML_LANG, splitLocale } from '#lib/i18n/locales.ts';

/**
 * Writes the real language into `<html lang>`.
 *
 * On a static host this hook still runs — during prerendering, at build time — so the
 * generated HTML carries the right language before any JavaScript executes. Setting
 * the attribute from an effect instead would leave every prerendered page claiming
 * `lang="en"` to the crawler and to a screen reader on first paint.
 */
export const handle: Handle = ({ event, resolve: resolveRequest }) => {
	const basePath = resolve('').replace(/\/+$/, '');
	const pathname =
		basePath && event.url.pathname.startsWith(basePath)
			? event.url.pathname.slice(basePath.length)
			: event.url.pathname;

	const { locale } = splitLocale(pathname);

	return resolveRequest(event, {
		transformPageChunk: ({ html }) => html.replace('%lang%', HTML_LANG[locale])
	});
};
