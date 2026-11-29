// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/environment', () => ({ browser: true, dev: false }));

function makeStorage(): Storage {
	const data = new Map<string, string>();
	return {
		get length() {
			return data.size;
		},
		key: (i: number) => [...data.keys()][i] ?? null,
		getItem: (k: string) => data.get(k) ?? null,
		setItem: (k: string, v: string) => void data.set(k, String(v)),
		removeItem: (k: string) => void data.delete(k),
		clear: () => data.clear()
	};
}

function setWindow(options: { innerWidth: number; coarsePointer: boolean }) {
	vi.stubGlobal('window', {
		innerWidth: options.innerWidth,
		matchMedia: (query: string) => ({
			matches: query === '(pointer: coarse)' ? options.coarsePointer : false
		})
	});
}

function makeClickEvent(overrides: Partial<MouseEvent> = {}): MouseEvent {
	return {
		button: 0,
		metaKey: false,
		ctrlKey: false,
		shiftKey: false,
		altKey: false,
		preventDefault: vi.fn(),
		stopPropagation: vi.fn(),
		...overrides
	} as unknown as MouseEvent;
}

describe('standMode', () => {
	let store: Storage;

	beforeEach(() => {
		vi.resetModules();
		store = makeStorage();
		vi.stubGlobal('localStorage', store);
		setWindow({ innerWidth: 1280, coarsePointer: false });
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('defaults to adaptive mode (enabled on desktop, disabled on mobile/touch)', async () => {
		const { standMode, isMobileOrTouchDevice } = await import('./standMode.svelte');

		expect(standMode.mode).toBe('adaptive');
		expect(isMobileOrTouchDevice()).toBe(false);
		expect(standMode.enabled).toBe(true);

		setWindow({ innerWidth: 390, coarsePointer: true });
		expect(isMobileOrTouchDevice()).toBe(true);
		expect(standMode.enabled).toBe(false);
	});

	it('restores stored mode from localStorage under adoptananimal_ prefix', async () => {
		store.setItem('adoptananimal_standMode', 'qr');
		const { standMode } = await import('./standMode.svelte');
		expect(standMode.mode).toBe('qr');

		vi.resetModules();
		store.setItem('adoptananimal_standMode', '0');
		const mod2 = await import('./standMode.svelte');
		expect(mod2.standMode.mode).toBe('messengers');
	});

	it('applies ?stand= parameter values and persists them', async () => {
		const { standMode } = await import('./standMode.svelte');

		standMode.applyParam('qr');
		expect(standMode.mode).toBe('qr');
		expect(store.getItem('adoptananimal_standMode')).toBe('qr');

		standMode.applyParam('0');
		expect(standMode.mode).toBe('messengers');
		expect(store.getItem('adoptananimal_standMode')).toBe('messengers');

		standMode.applyParam('adaptive');
		expect(standMode.mode).toBe('adaptive');
		expect(store.getItem('adoptananimal_standMode')).toBe('adaptive');

		standMode.applyParam('1');
		expect(standMode.mode).toBe('qr');

		standMode.applyParam('unknown');
		expect(standMode.mode).toBe('qr');
	});

	it('always enables QR in qr mode and disables in messengers mode regardless of viewport', async () => {
		const { standMode } = await import('./standMode.svelte');

		setWindow({ innerWidth: 375, coarsePointer: true });
		standMode.setMode('qr');
		expect(standMode.enabled).toBe(true);

		setWindow({ innerWidth: 1440, coarsePointer: false });
		standMode.setMode('messengers');
		expect(standMode.enabled).toBe(false);
	});

	it('handleContactClick intercepts primary clicks when enabled and respects modifier keys', async () => {
		const { standMode } = await import('./standMode.svelte');

		standMode.setMode('qr');
		const modified = makeClickEvent({ ctrlKey: true });
		expect(standMode.handleContactClick(modified)).toBe(false);
		expect(standMode.modalOpen).toBe(false);

		const normal = makeClickEvent();
		expect(standMode.handleContactClick(normal)).toBe(true);
		expect(normal.preventDefault).toHaveBeenCalledOnce();
		expect(normal.stopPropagation).toHaveBeenCalledOnce();
		expect(standMode.modalOpen).toBe(true);

		standMode.closeModal();
		expect(standMode.modalOpen).toBe(false);

		standMode.setMode('messengers');
		const direct = makeClickEvent();
		expect(standMode.handleContactClick(direct)).toBe(false);
		expect(direct.preventDefault).not.toHaveBeenCalled();
		expect(standMode.modalOpen).toBe(false);
	});
});
