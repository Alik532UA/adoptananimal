import type { BetaCheck } from '../types';

/** The favourites page: /favorites, and what the counter in the header claims. */
export const favoriteChecks: readonly BetaCheck[] = [
	{
		id: 'favorites_1',
		category: { uk: 'Порожній стан', en: 'Empty state' },
		text: {
			uk: 'Відкрийте обране, не додавши нічого. Мусить бути повідомлення й кнопки до розділів котів і собак, а не порожня сторінка.',
			en: 'Open favourites without adding anything. There must be a message and buttons to the cat and dog sections, not an empty page.'
		},
		testid: 'no-favorites-message',
		coverage: 'covered',
		test: 'tests/favorites.spec.ts'
	},
	{
		id: 'favorites_2',
		category: { uk: 'Збереження', en: 'Persistence' },
		text: {
			uk: 'Додайте дві тварини в обране й закрийте браузер повністю. Після повторного відкриття сайту обидві мусять бути на місці.',
			en: 'Add two animals to favourites and close the browser completely. Both must still be there when you open the site again.'
		},
		steps: {
			uk: [
				'У розділах «Коти» або «Собаки» додайте дві тварини в обране кнопкою із серцем',
				'Повністю закрийте браузер, відкрийте сайт знову й перейдіть у «Обране» в шапці'
			],
			en: [
				'In «Cats» or «Dogs», save two animals with the heart button',
				'Close the browser completely, reopen the site, and open «Favorites» in the header'
			]
		},
		coverage: 'covered',
		test: 'tests/favorites.spec.ts'
	},
	{
		id: 'favorites_3',
		category: { uk: 'Лічильник', en: 'Counter' },
		text: {
			uk: 'Порівняйте число біля серця в шапці з кількістю карток на сторінці обраного. Вони мусять збігатися.',
			en: 'Compare the number beside the heart in the header with the number of cards on the favourites page. They must agree.'
		},
		testid: 'nav-favorites-link',
		coverage: 'testable'
	},
	{
		id: 'favorites_4',
		category: { uk: 'Видалення', en: 'Removal' },
		text: {
			uk: 'Натисніть залите серце на картці в обраному. Картка мусить зникнути зі сторінки, а число в шапці — зменшитися на одиницю.',
			en: 'Press the filled heart on a card in favourites. The card must leave the page and the number in the header must drop by one.'
		},
		steps: {
			uk: [
				'Додайте хоча б одну тварину в обране й відкрийте сторінку «Обране»',
				'Натисніть заповнене серце на картці'
			],
			en: [
				'Save at least one animal to favourites and open «Favorites»',
				'Press the filled heart on a card'
			]
		},
		testid: 'animal-card-*-favorite-btn',
		coverage: 'covered',
		test: 'tests/favorites.spec.ts'
	},
	{
		id: 'favorites_5',
		category: { uk: 'Видалення', en: 'Removal' },
		text: {
			uk: 'Приберіть з обраного всі тварини по одній. Порожнього списку без повідомлення бути НЕ мусить — після останньої мусить з’явитися той самий текст, що й на початку.',
			en: 'Remove every animal from favourites one at a time. There must be NO empty list without a message — after the last one the same text as at the start must appear.'
		},
		steps: {
			uk: [
				'Додайте дві тварини в обране й відкрийте «Обране»',
				'По черзі натисніть серце на кожній картці, доки список не спорожніє'
			],
			en: [
				'Save two animals to favourites and open «Favorites»',
				'Press the heart on each card in turn until the list is empty'
			]
		},
		testid: 'animal-card-*-favorite-btn',
		negative: true,
		coverage: 'manual'
	},
	{
		id: 'favorites_6',
		category: { uk: 'Прилаштовані', en: 'Adopted' },
		text: {
			uk: 'Додайте в обране прилаштовану тварину. У списку обраного вона мусить лишитися приглушеною так само, як у розділі.',
			en: 'Add an adopted animal to favourites. In the favourites list it must stay dimmed exactly as it is in its section.'
		},
		steps: {
			uk: [
				'У розділі «Коти» або «Собаки» знайдіть приглушену картку прилаштованої тварини й натисніть серце',
				'Відкрийте «Обране» в шапці й перевірте вигляд цієї картки'
			],
			en: [
				'In «Cats» or «Dogs», find a dimmed card of an adopted animal and press its heart',
				'Open «Favorites» in the header and inspect that card'
			]
		},
		testid: 'animal-card-*-favorite-btn',
		coverage: 'manual'
	}
];
