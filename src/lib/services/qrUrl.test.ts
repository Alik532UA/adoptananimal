// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildQrTargetUrl } from './qrUrl';

describe('buildQrTargetUrl', () => {
	it('preserves locale, path, and animal/filter params while stripping stand/debug/hotkeys', () => {
		const result = buildQrTargetUrl(
			'https://adoptananimal.in.ua/uk/adopt/cat/barsik?stand=qr&debug=1&hotkeys=1&animal=Barsik'
		);
		expect(result).toBe('https://adoptananimal.in.ua/uk/adopt/cat/barsik?animal=Barsik');
	});

	it('returns clean URL without trailing ? when only service params were present', () => {
		const result = buildQrTargetUrl('https://adoptananimal.in.ua/adopt/dog?stand=adaptive&debug=0');
		expect(result).toBe('https://adoptananimal.in.ua/adopt/dog');
	});

	it('returns raw input unchanged if URL cannot be parsed', () => {
		expect(buildQrTargetUrl('not a valid url')).toBe('not a valid url');
	});
});
