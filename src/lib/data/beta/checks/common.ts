import type { BetaCheck } from '../types';

/**
 * Everything that is the same on every page: header, pickers, scrollbar, toasts,
 * footer. This tab claims no route of its own — the chrome has none.
 */
export const commonChecks: readonly BetaCheck[] = [
	{
		id: 'common_1',
		category: { uk: 'Тема', en: 'Theme' },
		text: {
			uk: 'Натисніть кнопку теми в шапці. Мусить відкритися список із чотирьох тем із позначеною поточною; вибір теми одразу міняє кольори сторінки.',
			en: 'Press the theme button in the header. A list of four themes must open with the current one marked; picking one changes the page colours at once.'
		},
		testid: 'theme-toggle-btn',
		coverage: 'covered',
		test: 'tests/ui.spec.ts'
	},
	{
		id: 'common_15',
		category: { uk: 'Тема', en: 'Theme' },
		text: {
			uk: 'На комп’ютері відкрийте список тем і наведіть курсор на тему, якою ЗАРАЗ не користуєтесь, не натискаючи. Сторінка мусить показати цю тему цілком, а щойно курсор піде — повернутися до попередньої. Самі пункти списку мусять бути пофарбовані кожен під СВОЮ тему, а не всі під поточну.',
			en: 'On a desktop, open the theme list and hover a theme you are NOT using, without clicking. The page must show that theme in full and return to the previous one as soon as the pointer leaves. The list items themselves must each be coloured in THEIR OWN theme, not all in the current one.'
		},
		testid: 'theme-menu',
		steps: {
			uk: [
				'На комп’ютері натисніть кнопку зміни теми в шапці',
				'Наведіть курсор на іншу тему у списку, не натискаючи',
				'Відведіть курсор за межі меню'
			],
			en: [
				'On a desktop, press the theme button in the header',
				'Hover a different theme in the list without clicking',
				'Move the pointer outside the menu'
			]
		},
		coverage: 'manual'
	},
	{
		id: 'common_2',
		category: { uk: 'Тема', en: 'Theme' },
		text: {
			uk: 'Оберіть тему, перезавантажте сторінку клавішею F5. Обрана тема мусить лишитися; білого спалаху між завантаженням і кольорами бути НЕ мусить.',
			en: 'Pick a theme, then reload with F5. The theme must survive, and there must be NO white flash between the load and the colours.'
		},
		steps: {
			uk: [
				'Натисніть кнопку зміни теми в шапці й оберіть іншу тему',
				'Перезавантажте сторінку клавішею F5'
			],
			en: [
				'Press the theme button in the header and pick a different theme',
				'Reload the page with F5'
			]
		},
		testid: 'theme-toggle-btn',
		negative: true,
		coverage: 'manual'
	},
	{
		id: 'common_3',
		category: { uk: 'Тема', en: 'Theme' },
		text: {
			uk: 'Пройдіть усі чотири теми на цій сторінці. У кожній усі написи мусять читатися; напису, що зливається з тлом, бути НЕ мусить.',
			en: 'Walk through all four themes on this page. Every label must stay readable in each; no label may blend into its background.'
		},
		steps: {
			uk: [
				'Натисніть кнопку зміни теми в шапці',
				'По черзі оберіть кожну з чотирьох тем: Сонячний сад, Темний ліс, Магічний захід, Зимова казка'
			],
			en: [
				'Press the theme button in the header',
				'Select each of the four themes in turn: Sunny Garden, Dark, Vibrant, Winter'
			]
		},
		testid: 'theme-toggle-btn',
		negative: true,
		coverage: 'covered',
		test: 'tests/a11y.spec.ts'
	},
	{
		id: 'common_4',
		category: { uk: 'Вигляд', en: 'Style' },
		text: {
			uk: 'Натисніть кнопку вигляду. Мусить бути рівно два варіанти; перемикання міняє форму кутів у кнопок і карток, а кольори лишає ті самі.',
			en: 'Press the style button. There must be exactly two options; switching changes the corner shapes of buttons and cards and leaves the colours alone.'
		},
		testid: 'style-toggle-btn',
		coverage: 'covered',
		test: 'tests/skin-overrides.spec.ts'
	},
	{
		id: 'common_5',
		category: { uk: 'Мова', en: 'Language' },
		text: {
			uk: 'Натисніть кнопку мови й оберіть українську. Адреса мусить початися з /uk/, а всі підписи стати українськими — включно з шапкою й підвалом.',
			en: 'Press the language button and pick Ukrainian. The address must start with /uk/ and every label must turn Ukrainian — header and footer included.'
		},
		testid: 'lang-toggle-btn',
		steps: {
			uk: ['Натисніть кнопку вибору мови в шапці', 'Оберіть «Українська» зі списку'],
			en: ['Press the language button in the header', 'Select Ukrainian from the list']
		},
		coverage: 'covered',
		test: 'tests/i18n.spec.ts'
	},
	{
		id: 'common_6',
		category: { uk: 'Мова', en: 'Language' },
		text: {
			uk: 'Оберіть німецьку, потім нідерландську. Англійських рядків серед підписів лишитися НЕ мусить.',
			en: 'Pick German, then Dutch. No English strings may be left among the labels.'
		},
		steps: {
			uk: [
				'Натисніть кнопку вибору мови в шапці й оберіть «Deutsch»',
				'Знову відкрийте меню мови й оберіть «Nederlands»'
			],
			en: [
				'Press the language button in the header and select «Deutsch»',
				'Open the language menu again and select «Nederlands»'
			]
		},
		testid: 'lang-toggle-btn',
		negative: true,
		coverage: 'manual'
	},
	{
		id: 'common_7',
		category: { uk: 'Смуга прокрутки', en: 'Scrollbar' },
		text: {
			uk: 'Клацніть правою кнопкою по смузі прокрутки справа. Мусить відкритися меню з чотирьох варіантів; візуальна мінімапа показує зменшену копію сторінки з фотографіями.',
			en: 'Right-click the scrollbar on the right. A menu of four options must open; the visual minimap shows a shrunken copy of the page, photographs and all.'
		},
		steps: {
			uk: [
				'На комп’ютері клацніть правою кнопкою по смузі прокрутки біля правого краю вікна',
				'Оберіть у меню пункт «Мінімапа»'
			],
			en: [
				'On a desktop, right-click the scrollbar along the right edge of the window',
				'Select «Minimap» from the context menu'
			]
		},
		testid: 'page-scrollbar-container',
		coverage: 'testable'
	}
];
