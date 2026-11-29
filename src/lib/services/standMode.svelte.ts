import { browser } from '$app/environment';
import { storage } from './storage';

export type ContactMode = 'messengers' | 'adaptive' | 'qr';

/** Storage key; the storage facade prepends the `adoptananimal_` prefix. */
const STORAGE_KEY = 'standMode';

/**
 * Detects whether the current device is a phone, touch device, or narrow viewport.
 * In `adaptive` mode, those devices open the direct action first, while desktop
 * pointers open the QR code modal first.
 */
export function isMobileOrTouchDevice(): boolean {
	if (!browser) return false;
	const hasCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
	return hasCoarsePointer || window.innerWidth <= 768;
}

function parseStoredMode(raw: string | null): ContactMode {
	if (raw === 'messengers' || raw === '0') return 'messengers';
	if (raw === 'qr' || raw === '1') return 'qr';
	return 'adaptive';
}

class StandModeState {
	/**
	 * Contact & adoption action mode:
	 * - `messengers`: always open the direct action + show a subtle QR button
	 * - `adaptive` (default): open QR modal first on desktop, direct action on mobile
	 * - `qr`: always open QR modal first on all devices (demo stand mode)
	 */
	mode = $state<ContactMode>('adaptive');
	modalOpen = $state(false);

	constructor() {
		if (browser) {
			this.mode = parseStoredMode(storage.get(STORAGE_KEY));
		}
	}

	/** Whether clicking a contact or adoption action should open the QR modal first. */
	get enabled(): boolean {
		if (this.mode === 'qr') return true;
		if (this.mode === 'messengers') return false;
		return !isMobileOrTouchDevice();
	}

	/**
	 * Applies `?stand=` (`messengers` | `adaptive` | `qr` | `1` | `0`) from the URL
	 * and persists the selection in `localStorage`.
	 */
	applyParam(value: string | null): void {
		if (value === '1' || value === 'qr') this.setMode('qr');
		else if (value === '0' || value === 'messengers') this.setMode('messengers');
		else if (value === 'adaptive') this.setMode('adaptive');
	}

	setMode(mode: ContactMode): void {
		this.mode = mode;
		storage.set(STORAGE_KEY, mode);
	}

	openModal(): void {
		this.modalOpen = true;
	}

	closeModal(): void {
		this.modalOpen = false;
	}

	/**
	 * Intercepts a click on a contact or adoption button: when QR priority is active
	 * (`qr`, or `adaptive` on desktop), opens the QR modal instead of navigating away.
	 */
	handleContactClick(event: MouseEvent): boolean {
		if (!this.enabled) return false;
		if (
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey ||
			(event.button !== undefined && event.button !== 0)
		) {
			return false;
		}
		event.preventDefault();
		event.stopPropagation();
		this.openModal();
		return true;
	}

	/**
	 * Intercepts an internal navigation action (e.g. `/apply`) only in explicit
	 * demo-stand mode (`qr`), so normal desktop visitors can still fill the form.
	 */
	handleStandOnlyClick(event: MouseEvent): boolean {
		if (this.mode !== 'qr') return false;
		if (
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey ||
			(event.button !== undefined && event.button !== 0)
		) {
			return false;
		}
		event.preventDefault();
		event.stopPropagation();
		this.openModal();
		return true;
	}
}

const QR_TRIGGER_LABELS: Record<string, string> = {
	uk: 'QR-код для іншого пристрою',
	de: 'QR-Code für ein anderes Gerät',
	nl: 'QR-code voor een ander apparaat'
};

/** Lightweight label for QR trigger buttons so full `qrStrings.ts` stays lazy. */
export function qrTriggerLabel(locale: string): string {
	return QR_TRIGGER_LABELS[locale] ?? 'QR code for another device';
}

export const standMode = new StandModeState();
