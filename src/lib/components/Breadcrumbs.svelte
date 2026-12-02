<script lang="ts">
	import { localePath } from '#lib/utils/withBase.ts';
	import { t } from '#lib/i18n/index.ts';

	interface Props {
		items: { label: string; href?: string }[];
	}

	let { items }: Props = $props();
</script>

<nav class="breadcrumbs" aria-label={t('a11y.breadcrumb')} data-testid="breadcrumb-nav">
	<ol class="breadcrumbs__list">
		<li class="breadcrumbs__item">
			<a href={localePath('/')} data-testid="breadcrumb-home-link">{t('breadcrumb.home')}</a>
		</li>
		{#each items as item, i (item.label)}
			<li class="breadcrumbs__item">
				<span class="breadcrumbs__separator">/</span>
				{#if item.href && i < items.length - 1}
					<a
						href={localePath(item.href)}
						data-testid={`breadcrumb-${item.label.toLowerCase()}-link`}
					>
						{item.label}
					</a>
				{:else}
					<span
						class="breadcrumbs__current"
						aria-current="page"
						data-testid={`breadcrumb-${item.label.toLowerCase()}-label`}
					>
						{item.label}
					</span>
				{/if}
			</li>
		{/each}
	</ol>
</nav>

<style>
	.breadcrumbs__list {
		display: flex;
		flex-wrap: wrap;
		list-style: none;
		padding: 0;
		margin: 0;
		font-size: 0.9rem;
		font-weight: 500;
	}

	.breadcrumbs__item {
		display: flex;
		align-items: center;
		/* inherit, not a page-background colour: this renders on the hero, which
		   sets its own foreground. Forcing --color-text-muted gave 1.18:1. */
		color: inherit;
	}

	.breadcrumbs a {
		color: inherit;
		text-decoration: underline;
		text-underline-offset: 3px;
		transition: all var(--transition-fast);
	}

	.breadcrumbs a:hover {
		color: var(--color-primary);
	}

	.breadcrumbs__separator {
		margin: 0 var(--space-sm);
		opacity: 0.85;
	}

	.breadcrumbs__current {
		font-weight: 700;
		/* inherit, not --color-text: this component renders on the coloured hero,
		   which sets its own foreground. */
		color: inherit;
	}

	/* Style overrides */
	:global([data-style='minimal']) .breadcrumbs__item {
		color: var(--color-text-muted);
		text-transform: uppercase;
		font-family: var(--font-accent);
		font-size: 0.75rem;
	}

	:global([data-style='minimal']) .breadcrumbs__current {
		color: var(--color-text);
	}

	/*
	 * A scrim, not --color-overlay-light.
	 *
	 * That token is white — 80% of it in winter, 60% in light-green — so the pill lifted
	 * the hero almost to white while the text stayed the white it inherits from the hero.
	 * The crumbs were legible only because the reader knew what they said.
	 *
	 * Plain black rather than a theme colour, because the job is "darken whatever is
	 * behind me". White already clears 4.5:1 on every theme's hero — that is what those
	 * hero colours were darkened for — and a black scrim can only take that further, so
	 * this cannot go wrong in a theme nobody develops in.
	 */
	:global([data-style='playful']) .breadcrumbs {
		background: rgba(0, 0, 0, 0.28);
		padding: 4px 12px;
		border-radius: 12px;
		width: fit-content;
	}
</style>
