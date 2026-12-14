import type { BetaCheck } from '../types';

/**
 * Shared site-wide checks: scrollbar, footer contacts, toasts, back-to-top,
 * mobile layout and developer-only markers.
 */
export const commonExtraChecks: readonly BetaCheck[] = [
	{
		id: 'common_8',
		category: { uk: 'Смуга прокрутки', en: 'Scrollbar' },
		text: {
			uk: 'Увімкніть візуальну мінімапу й натисніть Tab кілька разів. Фокус НЕ мусить заходити в мінімапу — рамка ходить лише по справжній сторінці.',
			en: 'Turn the visual minimap on and press Tab a few times. Focus must NOT enter the minimap — the ring stays on the real page.'
		},
		steps: {
			uk: [
				'Клацніть правою кнопкою по смузі прокрутки справа й оберіть «Мінімапа»',
				'Натисніть клавішу Tab кілька разів поспіль'
			],
			en: [
				'Right-click the scrollbar on the right and select «Minimap»',
				'Press Tab several times in a row'
			]
		},
		testid: 'minimap-container',
		negative: true,
		coverage: 'covered',
		test: 'tests/scrollbar.spec.ts'
	},
	{
		id: 'common_9',
		category: { uk: 'Пошта', en: 'Email' },
		text: {
			uk: 'У підвалі натисніть логотип Notpfote, щоб розкрити акаунти, і натисніть пошту. Мусить з’явитися повідомлення біля самої адреси з кнопкою «Відкрити пошту», а адреса — потрапити в буфер обміну: вставте її кудись.',
			en: 'In the footer, press the Notpfote logo to reveal its accounts, then press the mail one. A message must appear beside the address itself with an «Open mail client» button, and the address must be in the clipboard — paste it somewhere.'
		},
		steps: {
			uk: [
				'Прокрутіть сторінку до підвалу',
				'Наведіть або натисніть логотип Notpfote, щоб відкрити список контактів',
				'Натисніть іконку пошти й вставте скопійовану адресу в будь-яке текстове поле'
			],
			en: [
				'Scroll down to the footer',
				'Hover or tap the Notpfote logo to open its contacts list',
				'Press the mail icon and paste the copied address into any text field'
			]
		},
		testid: 'footer-org-notpfote-mail-link',
		coverage: 'testable'
	},
	{
		id: 'common_10',
		category: { uk: 'Повідомлення', en: 'Toasts' },
		text: {
			uk: 'Викличте повідомлення й тримайте на ньому курсор. Поки курсор на ньому, воно зникнути НЕ мусить.',
			en: 'Trigger a message and keep the pointer on it. While the pointer is there it must NOT disappear.'
		},
		steps: {
			uk: [
				'Викличте спливаюче повідомлення, наприклад натиснувши пошту в підвалі',
				'Наведіть курсор на повідомлення й не прибирайте його'
			],
			en: [
				'Trigger a toast notification, for example by clicking an email address in the footer',
				'Keep the pointer over the notification without moving away'
			]
		},
		testid: 'footer-org-notpfote-mail-link',
		negative: true,
		coverage: 'covered',
		test: 'tests/toast.spec.ts'
	},
	{
		id: 'common_11',
		category: { uk: 'Нагору', en: 'Back to top' },
		text: {
			uk: 'Прокрутіть сторінку вниз. Праворуч знизу мусить з’явитися кругла кнопка зі стрілкою; натиснута — плавно повертає на початок.',
			en: 'Scroll the page down. A round arrow button must appear at the bottom right; pressing it glides back to the start.'
		},
		testid: 'back-to-top-btn',
		coverage: 'testable'
	},
	{
		id: 'common_12',
		category: { uk: 'Телефон', en: 'Phone' },
		text: {
			uk: 'На телефоні натисніть кнопку меню в шапці. Пункти мусять бути рядками на всю ширину; поточна сторінка позначена не лише кольором, а й білою смужкою зліва.',
			en: 'On a phone, press the menu button in the header. Items must be full-width rows, and the current page is marked by a white bar on the left as well as by colour.'
		},
		testid: 'mobile-menu-burger-btn',
		steps: {
			uk: [
				'Відкрийте сайт на телефоні або звузьте вікно до вузької ширини',
				'Натисніть кнопку меню в шапці'
			],
			en: [
				'Open the site on a phone or narrow the browser window',
				'Press the menu button in the header'
			]
		},
		coverage: 'covered',
		test: 'tests/ui.spec.ts'
	},
	{
		id: 'common_13',
		category: { uk: 'Телефон', en: 'Phone' },
		text: {
			uk: 'На телефоні поверніть його горизонтально й пройдіть сторінки. Сторінка НЕ мусить їхати вбік — горизонтальної прокрутки бути не мусить ніде.',
			en: 'On a phone, turn it sideways and walk the pages. The page must NOT slide sideways — no horizontal scrolling anywhere.'
		},
		negative: true,
		coverage: 'covered',
		test: 'tests/fluid-sizing.spec.ts'
	},
	{
		id: 'common_14',
		category: { uk: 'Службове', en: 'Internal' },
		text: {
			uk: 'Пройдіть кілька сторінок. Червоної круглої кнопки з цифрою в лівому нижньому куті бути НЕ мусить — вона лише для розробника.',
			en: 'Walk a few pages. There must be NO red round button with a number in the bottom-left corner — that one is for the developer only.'
		},
		testid: 'debug-log-copy-btn',
		negative: true,
		coverage: 'manual'
	}
];
