<script lang="ts">
	import type { QrStrings } from '#lib/data/qrStrings.ts';
	import { standMode, type ContactMode } from '#lib/services/standMode.svelte.ts';

	const MODE_OPTIONS: ContactMode[] = ['messengers', 'adaptive', 'qr'];

	let { qrStrings }: { qrStrings: QrStrings } = $props();
</script>

<div class="stand-menu" data-testid="qr-stand-menu">
	<span class="stand-menu__label">{qrStrings.modeLabel}</span>
	<div class="ios-segmented" role="radiogroup" aria-label={qrStrings.modeLabel}>
		{#each MODE_OPTIONS as modeOption (modeOption)}
			<button
				type="button"
				role="radio"
				aria-checked={standMode.mode === modeOption}
				class="ios-segmented__btn"
				class:ios-segmented__btn--active={standMode.mode === modeOption}
				data-testid="qr-mode-{modeOption}-btn"
				onclick={() => standMode.setMode(modeOption)}
			>
				{qrStrings.modeOptions[modeOption]}
			</button>
		{/each}
	</div>
	<p class="stand-menu__hint">{qrStrings.modeHints[standMode.mode]}</p>
</div>

<style>
	.stand-menu {
		width: 100%;
		padding: 12px;
		border-radius: var(--radius-md);
		background: var(--control-surface);
		border: 1px solid var(--color-border);
		display: flex;
		flex-direction: column;
		gap: 8px;
		text-align: center;
	}

	.stand-menu__label {
		font-size: 0.82rem;
		font-weight: 700;
		color: var(--color-text-muted);
	}

	.ios-segmented {
		display: flex;
		flex-wrap: wrap;
		gap: 3px;
		padding: 3px;
		border-radius: 12px;
		background: color-mix(in srgb, var(--color-text) 12%, transparent);
	}

	.ios-segmented__btn {
		flex: 1 1 auto;
		min-width: 0;
		border: none;
		background: transparent;
		color: var(--color-text);
		font-size: 0.78rem;
		font-weight: 700;
		line-height: 1.2;
		white-space: nowrap;
		padding: 7px 10px;
		border-radius: 9px;
		cursor: pointer;
		transition:
			background 0.2s ease,
			color 0.2s ease,
			box-shadow 0.2s ease;
	}

	.ios-segmented__btn--active {
		background: var(--color-bg-card);
		color: var(--color-primary);
		box-shadow: var(--shadow-sm);
	}

	.stand-menu__hint {
		margin: 0;
		font-size: 0.78rem;
		line-height: 1.35;
		color: var(--color-text-muted);
	}
</style>
