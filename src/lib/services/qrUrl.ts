import { SvelteURL } from 'svelte/reactivity';

/** Service query parameters that must not leak into a QR code scanned on another device. */
const STRIPPED_PARAMS = ['stand', 'debug', 'hotkeys'] as const;

/**
 * Builds a clean QR target URL from the current page URL, preserving path,
 * locale, and animal/filter query parameters while stripping stand/debug flags.
 */
export function buildQrTargetUrl(rawUrl: string): string {
	try {
		const url = new SvelteURL(rawUrl);
		for (const param of STRIPPED_PARAMS) {
			url.searchParams.delete(param);
		}
		return url.toString();
	} catch {
		return rawUrl;
	}
}
