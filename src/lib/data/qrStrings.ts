import type { Locale } from '#lib/i18n/locales.ts';
import type { ContactMode } from '#lib/services/standMode.svelte.ts';

export interface QrStrings {
	title: string;
	subtitle: string;
	actionLabel: string;
	applyButton: string;
	close: string;
	modeLabel: string;
	modeOptions: Record<ContactMode, string>;
	modeHints: Record<ContactMode, string>;
	qrIconLabel: string;
}

const en: QrStrings = {
	title: 'Open on another device',
	subtitle: 'Scan the QR code with your phone camera to open this page and apply or contact us',
	actionLabel: 'Or continue on this device',
	applyButton: 'Go to adoption form',
	close: 'Close',
	modeLabel: 'Contact & apply button mode',
	modeOptions: {
		messengers: 'Direct',
		adaptive: 'Auto',
		qr: 'QR code'
	},
	modeHints: {
		messengers: 'Always opens the adoption form or email directly with a QR button on all devices',
		adaptive: 'Opens QR code first on desktop, direct action on mobile',
		qr: 'Always opens QR code first on all devices (demo stand mode)'
	},
	qrIconLabel: 'QR code for another device'
};

const uk: QrStrings = {
	title: 'Відкрити на іншому пристрої',
	subtitle:
		'Відскануйте QR-код камерою іншого пристрою, щоб відкрити цю сторінку, подати заявку чи написати нам',
	actionLabel: 'Або продовжити з цього пристрою',
	applyButton: 'Перейти до анкети усиновлення',
	close: 'Закрити',
	modeLabel: 'Режим кнопки заявки та зв’язку',
	modeOptions: {
		messengers: 'Прямий',
		adaptive: 'Авто',
		qr: 'QR-код'
	},
	modeHints: {
		messengers: 'На всіх пристроях одразу відкривається анкета чи пошта та показується кнопка QR',
		adaptive: 'На комп’ютері одразу відкривається QR-код, на телефоні — анкета чи пошта',
		qr: 'На всіх пристроях одразу відкривається QR-код (режим стенда)'
	},
	qrIconLabel: 'QR-код для іншого пристрою'
};

const de: QrStrings = {
	title: 'Auf einem anderen Gerät öffnen',
	subtitle:
		'Scannen Sie den QR-Code mit der Kamera Ihres Handys, um diese Seite zu öffnen und sich zu bewerben',
	actionLabel: 'Oder auf diesem Gerät fortfahren',
	applyButton: 'Zum Adoptionsformular',
	close: 'Schließen',
	modeLabel: 'Modus der Kontakt- & Bewerbungsschaltfläche',
	modeOptions: {
		messengers: 'Direkt',
		adaptive: 'Auto',
		qr: 'QR-Code'
	},
	modeHints: {
		messengers:
			'Öffnet auf allen Geräten direkt das Formular oder E-Mail mit einer QR-Schaltfläche',
		adaptive: 'Öffnet auf dem Desktop zuerst den QR-Code, auf dem Handy direkt',
		qr: 'Öffnet auf allen Geräten immer zuerst den QR-Code (Stand-Modus)'
	},
	qrIconLabel: 'QR-Code für ein anderes Gerät'
};

const nl: QrStrings = {
	title: 'Openen op een ander apparaat',
	subtitle: 'Scan de QR-code met de camera van uw telefoon om deze pagina te openen en te reageren',
	actionLabel: 'Of ga verder op dit apparaat',
	applyButton: 'Naar het adoptieformulier',
	close: 'Sluiten',
	modeLabel: 'Modus van contact- & aanvraagknop',
	modeOptions: {
		messengers: 'Direct',
		adaptive: 'Auto',
		qr: 'QR-code'
	},
	modeHints: {
		messengers: 'Opent op alle apparaten direct het formulier of e-mail met een QR-knop',
		adaptive: 'Opent op desktop eerst de QR-code, op mobiel direct',
		qr: 'Opent op alle apparaten altijd eerst de QR-code (standmodus)'
	},
	qrIconLabel: 'QR-code voor een ander apparaat'
};

const STRINGS: Record<Locale, QrStrings> = { en, uk, de, nl };

export function getQrStrings(locale: Locale): QrStrings {
	return STRINGS[locale] ?? en;
}
