import { defineParams } from '@sveltejs/kit/params';
import { PREFIXED_LOCALES } from '#lib/i18n/locales.ts';

/**
 * Without a matcher the optional [[lang]] segment would swallow every first path
 * segment, so /adopt would be read as the language "adopt" and the page would
 * silently not exist (SVELTEKIT-DATA § 2.2).
 */
const matchLang = (param: string) => (PREFIXED_LOCALES as readonly string[]).includes(param);

export const params = defineParams({
	lang: (param) => (matchLang(param) ? param : undefined)
});
