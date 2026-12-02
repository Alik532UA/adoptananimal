<script lang="ts">
	import { localePath, withBase } from '#lib/utils/withBase.ts';
	import AnimalCard from '#lib/components/animal/AnimalCard.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Carousel from '#lib/components/ui/Carousel.svelte';
	import PageMeta from '#lib/components/PageMeta.svelte';
	import { absoluteLocale } from '#lib/config.ts';
	import { HTML_LANG } from '#lib/i18n/locales.ts';
	import { t, tFormat, type TranslationKey } from '#lib/i18n/index.ts';
	import { settings, type Locale } from '#lib/services/settings.svelte.ts';
	import { interleaveByType, limitAdopted } from '#lib/utils/interleave.ts';

	let { data } = $props();

	/**
	 * The countries an animal can be sent to, and the language each flag switches into.
	 *
	 * The flags illustrate the sentence above them, so they are ordered by that sentence
	 * rather than by language. Austria has no locale of its own: `de` owns both flags,
	 * which is the same pairing the header's language menu already makes — see the
	 * `locales` list in HeaderControls.svelte, and keep the two in step.
	 *
	 * The native name, not a translated one. A language offers itself in its own words;
	 * a reader who cannot read the current language is exactly who this is for.
	 */
	const countries: {
		flag: string;
		nameKey: TranslationKey;
		locale: Locale;
		language: string;
		/**
		 * The flag's own proportions, taken from the `viewBox` of its SVG.
		 *
		 * The CSS gives these images a width and no height, so until the file arrives
		 * the browser cannot know how tall the row is and the section below it moves
		 * once it does. Per flag rather than one shared pair, because they are not all
		 * the same shape: uk, at and nl are 3:2, de is 5:3.
		 */
		width: number;
		height: number;
	}[] = [
		{
			flag: 'uk',
			nameKey: 'country.ua',
			locale: 'uk',
			language: 'Українська',
			width: 3,
			height: 2
		},
		{ flag: 'de', nameKey: 'country.de', locale: 'de', language: 'Deutsch', width: 5, height: 3 },
		{ flag: 'at', nameKey: 'country.at', locale: 'de', language: 'Deutsch', width: 3, height: 2 },
		{ flag: 'nl', nameKey: 'country.nl', locale: 'nl', language: 'Nederlands', width: 3, height: 2 }
	];

	/**
	 * The order the build produced, reshuffled once this is running in a browser.
	 *
	 * It cannot be shuffled in `load`: that runs at build time on a prerendered site,
	 * so a random order would be frozen into the HTML and every visitor would see the
	 * same "random" one — which is exactly what was happening. Shuffling after mount
	 * gives each visit its own order while the prerendered HTML stays stable for
	 * crawlers and for hydration.
	 */
	// A writable $derived: it holds the build order until the effect below replaces it,
	// and falls back to the build order again if the page data ever changes. The effect
	// depends on data.animals, not on this, so the assignment does not re-trigger it.
	let animals = $derived(data.animals);

	/**
	 * Whether the order on screen is the shuffled one.
	 *
	 * The build order is real markup and it is painted as soon as the HTML arrives —
	 * long before the bundle has downloaded and hydrated. So the same few animals led
	 * the carousel for as long as that took, and then everything moved at once. The
	 * cards stay in the HTML for crawlers and for the no-script case; what waits is
	 * showing them, and only when a script is there to do the shuffling.
	 */
	let shuffled = $state(false);

	$effect(() => {
		animals = interleaveByType(limitAdopted(data.animals));
		shuffled = true;
	});

	/**
	 * Головна як сутність (SEO-v9 § 3.1: «сайт із розділами — `WebSite`»).
	 *
	 * Мінімальний набір і жодного поля понад те, що видно на сторінці: назва,
	 * адреса цією мовою, мова, опис. Спокуса дописати сюди `Organization` була, і
	 * від неї варто утриматися — сайт це спільний проєкт ДВОХ організацій
	 * (Notpfote і Vet Crew), тож `Organization` довелося б або вигадати третю
	 * сутність, якої не існує, або назвати одну з двох і промовчати про другу.
	 * Обидва варіанти — розмітка того, чого на сторінці немає (§ 3.1).
	 *
	 * `url` через `absoluteLocale`, а не з `page.url`: під час пререндеру там
	 * стоїть хост-заглушка `sveltekit-prerender` (§ 1.3).
	 */
	const website = $derived({
		'@context': 'https://schema.org',
		'@type': 'WebSite',
		name: t('app.title'),
		url: absoluteLocale('/', settings.locale),
		inLanguage: HTML_LANG[settings.locale],
		description: t('meta.home.description')
	});
</script>

<PageMeta title={t('app.title.full')} description={t('meta.home.description')} jsonLd={website} />

<!-- Featured Carousel (Moved to the very beginning) -->
<section class="featured section">
	<div class="featured__carousel" class:featured__carousel--shuffled={shuffled}>
		<Carousel speed={30} testId="featured-carousel">
			{#each animals as animal, i (animal.slug)}
				<div class="carousel-item">
					<AnimalCard {animal} priority={i === 0} />
				</div>
			{/each}
		</Carousel>
	</div>

	<div class="container">
		<div class="featured__footer">
			<!-- The glyphs face inwards: the cat's follows its label, the dog's leads its
				 own, so side by side the two sit together in the middle rather than at the
				 far ends of the pair. Stacked on a narrow screen they both lead instead —
				 see .featured__footer below. -->
			<Button
				href={localePath('/adopt/cat')}
				variant="hero"
				size="lg"
				class="featured__browse"
				data-testid="featured-see-all-cats-link"
			>
				{t('featured.browseCats')}
				<Icon name="cat" size="1.2rem" />
			</Button>
			<Button
				href={localePath('/adopt/dog')}
				variant="hero"
				size="lg"
				class="featured__browse featured__browse--icon-first"
				data-testid="featured-see-all-dogs-link"
			>
				<Icon name="dog" size="1.2rem" />
				{t('featured.browseDogs')}
			</Button>
		</div>
	</div>
</section>

<!-- About Section -->
<section class="about section" id="about">
	<div class="container container--narrow">
		<div class="about__card glass-card">
			<h2 class="section__title">{t('about.title')}</h2>
			<p class="section__subtitle">{t('about.subtitle')}</p>

			<div class="about__content">
				<div class="about__text-item">
					<div class="about__text-icon"><Icon name="heart" size="1.2rem" /></div>
					<p>{t('about.p1')}</p>
				</div>
				<div class="about__text-item">
					<div class="about__text-icon"><Icon name="globe" size="1.2rem" /></div>
					<p>{t('about.p2')}</p>
				</div>
				<div class="about__text-item">
					<div class="about__text-icon"><Icon name="paw" size="1.2rem" /></div>
					<p>{t('about.p3')}</p>
				</div>
				<div class="about__text-item">
					<div class="about__text-icon"><Icon name="idea" size="1.2rem" /></div>
					<p>{t('about.p4')}</p>
				</div>
			</div>
		</div>

		<div class="about__note glass-card">
			<div class="about__note-visual">
				<!--
					Links, not decoration. A visitor who recognises their flag reaches for it
					before they find the picker in the header, and until now nothing happened.

					A real href rather than a click handler, for the same reason the header's
					language menu uses one: it can be opened in a new tab, a crawler can follow
					it, and it works before hydration. `setLocale` on top of the navigation
					records the choice, which is what makes the site keep offering that
					language on the next visit.

					The accessible name states the action, because that is what a link
					announces; the country the flag depicts stays in the image's alt.
				-->
				<div class="about__flags">
					{#each countries as country (country.flag)}
						<a
							class="about__flag-wrapper"
							href={localePath('/', country.locale)}
							hreflang={country.locale}
							aria-label={tFormat('a11y.switchLanguage', { language: country.language })}
							onclick={() => settings.setLocale(country.locale)}
							data-sveltekit-reset="false"
							data-testid="about-flag-{country.flag}-link"
						>
							<img
								src={withBase(`/images/flags/${country.flag}.svg`)}
								alt={t(country.nameKey)}
								class="about__flag"
								width={country.width}
								height={country.height}
								loading="lazy"
								decoding="async"
							/>
						</a>
					{/each}
				</div>
			</div>
			<div class="about__note-content">
				<!-- h3, not h4: this names a part of the section the h2 above opens, and there
					 is no h3 between them. Lighthouse scores the skip, and a screen reader
					 announcing "heading level four" invites its listener to look for the
					 level three that was never there. The look comes from the class. -->
				<h3 class="about__note-title">
					<Icon name="globe" size="1.2rem" />
					{t('about.note.title')}
				</h3>
				<p class="about__countries-main">{t('about.countries.text')}</p>
				<p class="about__note-text">{t('about.countries.expanding')}</p>
				<div class="about__thanks-wrapper">
					<span class="about__thanks-heart">
						<Icon name="heart-filled" size="1rem" class="text-danger" />
					</span>
					<p class="about__thanks"><strong>{t('about.thanks')}</strong></p>
				</div>
			</div>
		</div>
	</div>
</section>

<style>
	/* About Section - Premium Redesign */
	.about {
		position: relative;
		padding: var(--space-4xl) 0;
		overflow: hidden;
	}

	.about__card {
		position: relative;
		z-index: 1;
		/* The title below sizes itself against this card, not against the viewport. */
		container-type: inline-size;
		padding: var(--space-3xl);
		animation: fade-in-up 0.8s ease-out;
		margin-bottom: var(--space-xl);
	}

	@keyframes fade-in-up {
		from {
			opacity: 0;
			transform: translateY(30px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	:global([data-style='modern']) .about__card {
		border-radius: 32px;
	}

	:global([data-style='playful']) .about__card {
		border-radius: 48px;
		border-width: 0;
	}

	/*
	 * ONE LINE. Do not add wrapping here, and do not remove `white-space: nowrap`.
	 *
	 * It has been changed back more than once, so here is why it keeps looking broken
	 * and what actually fixes it. The four translations are four different lengths —
	 * German is the longest at 34 characters — and the title used to be sized in `vw`.
	 * At some viewport widths the longest one came out fractionally wider than the
	 * card: once a `width: fit-content` box overflows its container, `margin: auto`
	 * resolves to zero and the whole thing slams against the right edge. That is what
	 * "not centred" was. Wrapping fixed the centring and broke the one-line rule.
	 *
	 * The size is in `cqi` now — a share of *this card's* width, not the viewport's —
	 * so the longest translation always fits on one line whatever the layout does
	 * around it, and `margin: auto` keeps working. `tests/ui.spec.ts` fails if the
	 * title ever wraps or drifts off centre, in any of the four languages.
	 */
	.about .section__title {
		margin-top: 0;
		white-space: nowrap;
		max-width: 100%;
		display: block;
		width: fit-content;
		margin-left: auto;
		margin-right: auto;
		transition: all var(--transition-normal);
		cursor: default;
		position: relative;
		font-size: clamp(0.8rem, 5.2cqi, 2.5rem);
	}

	/*
	 * Declared at the root as the brand colour, which is what a title standing on the
	 * page wants; the playful skin puts it on a plate and lets a theme answer otherwise.
	 */
	.about .section__title:hover {
		color: var(--plate-title-hover);
	}

	.about .section__title::after {
		content: '';
		position: absolute;
		bottom: -4px;
		left: 50%;
		width: 0;
		height: 3px;
		background: var(--gradient-accent);
		border-radius: var(--radius-full);
		transition: all var(--transition-normal);
		transform: translateX(-50%);
	}

	.about .section__title:hover::after {
		width: 60%;
	}

	.about__content {
		display: grid;
		gap: var(--space-lg);
	}

	.about__text-item {
		display: flex;
		gap: var(--space-md);
		align-items: flex-start;
	}

	.about__text-icon {
		margin-top: 4px;
		color: var(--color-primary);
		flex-shrink: 0;
	}

	.about__text-item p {
		font-size: 1.1rem;
		line-height: 1.6;
		color: var(--color-text);
		margin: 0;
	}

	.about__note {
		display: flex;
		gap: var(--space-xl);
		padding: var(--space-xl);
		align-items: center;
		background: var(--glass-bg);
		-webkit-backdrop-filter: blur(var(--glass-blur));
		backdrop-filter: blur(var(--glass-blur));
		animation: fade-in-up 0.8s ease-out 0.2s backwards;
	}

	.about__note-visual {
		flex-shrink: 0;
	}

	.about__flags {
		display: grid;
		/* minmax(0, …) for the reason spelled out beside .grid--4 in app.css: a bare
		   1fr is minmax(auto, 1fr), and that auto is a floor (FLUID-SIZING-v8 § 1). */
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
		width: 110px;
	}

	/* `display: block` because this is an anchor now: left inline, the image would sit on
	   a text baseline and leave a strip of descender space inside the rounded corners. */
	.about__flag-wrapper {
		display: block;
		overflow: hidden;
		border-radius: 4px;
		box-shadow: var(--shadow-sm);
		transition: transform var(--transition-fast);
	}

	.about__flag-wrapper:hover {
		transform: scale(1.1) rotate(5deg);
	}

	.about__flag {
		width: 100%;
		/*
		 * `auto` is what turns the width/height attributes on the tag into an aspect
		 * ratio rather than a size.
		 *
		 * Without it those attributes are presentational: `height="2"` maps straight to
		 * the height property, `width: 100%` above overrides only the width, and the
		 * flag renders 51×6 — a stripe. Measured, not guessed: it is exactly what
		 * happened when the attributes were added and the rule left alone.
		 */
		height: auto;
		display: block;
	}

	.about__note-content {
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
	}

	.about__note-title {
		display: flex;
		align-items: center;
		gap: var(--space-xs);
		color: var(--color-primary-on-surface);
		font-size: 1.1rem;
		margin: 0;
	}

	.about__countries-main {
		font-weight: 800;
		font-size: 1.2rem;
		color: var(--color-text);
		margin: 0;
	}

	.about__note-text {
		color: var(--color-text-muted);
		font-size: 0.95rem;
		margin: 0;
	}

	.about__thanks-wrapper {
		display: flex;
		align-items: center;
		gap: var(--space-xs);
		margin-top: var(--space-xs);
	}

	.about__thanks {
		color: var(--color-primary-on-surface);
		margin: 0;
	}

	.carousel-item {
		width: 300px;
		flex-shrink: 0;
	}

	/*
	 * Hidden until shuffled, and only where a script exists to shuffle it.
	 * :global([data-js]) is set by the inline script in app.html before the first
	 * paint; without JS the attribute never appears, the rule never applies, and the
	 * carousel shows the build order rather than nothing at all.
	 *
	 * visibility, not display: the cards keep their space, so nothing below them moves
	 * when they appear.
	 */
	:global([data-js]) .featured__carousel {
		visibility: hidden;
		opacity: 0;
	}

	:global([data-js]) .featured__carousel--shuffled {
		visibility: visible;
		opacity: 1;
		transition: opacity var(--transition-normal);
	}

	@media (prefers-reduced-motion: reduce) {
		:global([data-js]) .featured__carousel--shuffled {
			transition: none;
		}
	}

	/*
	 * The section gives up exactly as much padding as the carousel took for its shadows.
	 *
	 * The scroller reserves room inside itself for the cards' shadows and only takes part
	 * of it back with a negative margin — see --shadow-room-* and --overhang-* in
	 * Carousel.svelte. What is left over is real spacing, and it landed on top of the
	 * spacing that was already here: the gap above the cards went from 64px to 80 and the
	 * gap below from 64 to 96. Both are back to 64, and the section is the height it was
	 * before the shadows had anywhere to go.
	 *
	 * So these two numbers are not free to change on their own. They are the other half of
	 * a sum, and the first half lives in Carousel.svelte.
	 */
	.featured {
		padding-top: var(--space-xl);
	}

	.featured__footer {
		text-align: center;
		margin-top: var(--space-md);
		display: flex;
		justify-content: center;
		gap: var(--space-lg);
		flex-wrap: wrap;
	}

	@media (max-width: 768px) {
		.featured__footer {
			flex-direction: column;
			align-items: stretch;
		}

		/*
		 * Stacked, both glyphs lead their label. Facing inwards only means anything while
		 * the buttons are side by side; one above the other it leaves the two icons on
		 * opposite sides of a column, which reads as a mistake rather than a pairing.
		 */
		.featured__footer :global(.featured__browse) {
			flex-direction: row-reverse;
		}

		.featured__footer :global(.featured__browse--icon-first) {
			flex-direction: row;
		}
		.about__note {
			flex-direction: column;
			text-align: center;
		}
		.about__card {
			padding: var(--space-xl);
		}
		.carousel-item {
			width: 260px;
		}
	}

	@media (max-width: 400px) {
		.about__card {
			/* 64px of padding on a 272px card is a third of it, and the one-line title
			   above has to fit in what is left — with, in the playful skin, a plate of its
			   own around it. 24px each side was still too much for the German title once
			   that plate arrived. */
			padding: var(--space-md);
		}
	}
</style>
