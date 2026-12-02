<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import QRCode from 'qrcode';
	import { page } from '$app/state';
	import { ADOPTION_EMAIL } from '#lib/config.ts';
	import { getQrStrings } from '#lib/data/qrStrings.ts';
	import { tFormat } from '#lib/i18n/index.ts';
	import { buildQrTargetUrl } from '#lib/services/qrUrl.ts';
	import { settings } from '#lib/services/settings.svelte.ts';
	import { standMode } from '#lib/services/standMode.svelte.ts';
	import { handleEmailClick } from '#lib/utils/emailAction.ts';
	import { focusTrap } from '#lib/utils/focusTrap.ts';
	import { localePath } from '#lib/utils/withBase.ts';
	import Icon from './Icon.svelte';
	import StandModeSegmented from './StandModeSegmented.svelte';

	/** Hold duration (ms) on the QR frame to toggle the hidden stand mode menu. */
	const LONG_PRESS_MS = 750;

	const qrStrings = $derived(getQrStrings(settings.locale));
	const animalName = $derived((page.data as { animal?: { name?: string } })?.animal?.name);
	const applyHref = $derived(
		localePath(animalName ? `/apply?animal=${encodeURIComponent(animalName)}` : '/apply')
	);
	const applyLabel = $derived(
		animalName ? tFormat('detail.applyAdoption', { name: animalName }) : qrStrings.applyButton
	);

	let qrDataUrl = $state('');
	let showStandMenu = $state(false);
	let holdTimer: ReturnType<typeof setTimeout> | undefined;

	onMount(async () => {
		const targetUrl = buildQrTargetUrl(window.location.href);
		try {
			const svg = await QRCode.toString(targetUrl, {
				type: 'svg',
				margin: 2,
				width: 220,
				color: {
					dark: '#111827',
					light: '#ffffff'
				}
			});
			qrDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
		} catch {
			qrDataUrl = '';
		}
	});

	onDestroy(() => {
		clearHoldTimer();
	});

	function clearHoldTimer() {
		if (holdTimer !== undefined) {
			clearTimeout(holdTimer);
			holdTimer = undefined;
		}
	}

	function handleQrPointerDown() {
		clearHoldTimer();
		holdTimer = setTimeout(() => {
			showStandMenu = !showStandMenu;
			holdTimer = undefined;
		}, LONG_PRESS_MS);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			event.preventDefault();
			standMode.closeModal();
		}
	}
</script>

<div
	class="qr-backdrop"
	role="dialog"
	aria-modal="true"
	aria-labelledby="qr-modal-title"
	data-testid="qr-modal-overlay"
	tabindex="-1"
	onclick={(e) => {
		if (e.target === e.currentTarget) standMode.closeModal();
	}}
	onkeydown={handleKeydown}
	use:focusTrap
>
	<div class="qr-card" data-testid="qr-modal-card">
		<button
			type="button"
			class="qr-close-btn"
			data-testid="qr-modal-close-btn"
			aria-label={qrStrings.close}
			onclick={() => standMode.closeModal()}
		>
			<Icon name="close" size="1.25rem" />
		</button>

		<h2 id="qr-modal-title" class="qr-title">{qrStrings.title}</h2>
		<p class="qr-subtitle">{qrStrings.subtitle}</p>

		<!-- Hidden gesture for stand staff: holding on the QR code toggles the mode switcher;
		     for visitors the QR frame is non-interactive (also reachable via ?stand=...). -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="qr-frame"
			data-testid="qr-code-container"
			onpointerdown={handleQrPointerDown}
			onpointerup={clearHoldTimer}
			onpointerleave={clearHoldTimer}
			onpointercancel={clearHoldTimer}
			oncontextmenu={(e) => e.preventDefault()}
		>
			{#if qrDataUrl}
				<img
					src={qrDataUrl}
					alt={qrStrings.title}
					class="qr-image"
					width="200"
					height="200"
					loading="eager"
					decoding="async"
				/>
			{/if}
		</div>

		{#if showStandMenu}
			<StandModeSegmented {qrStrings} />
		{/if}

		<div class="qr-actions">
			<span class="qr-actions__label">{qrStrings.actionLabel}</span>
			<a
				href={applyHref}
				class="btn btn--primary qr-actions__apply"
				data-testid="qr-apply-link"
				onclick={() => standMode.closeModal()}
			>
				<Icon name="application" size="1.05rem" />
				<span>{applyLabel}</span>
			</a>
			<a
				href="mailto:{ADOPTION_EMAIL}"
				class="qr-actions__email"
				data-testid="qr-email-link"
				onclick={(e) => {
					standMode.closeModal();
					handleEmailClick(e, ADOPTION_EMAIL);
				}}
			>
				<Icon name="email" size="1rem" />
				<span>{ADOPTION_EMAIL}</span>
			</a>
		</div>
	</div>
</div>

<style>
	.qr-backdrop {
		position: fixed;
		inset: 0;
		z-index: 10000;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 20px;
		background: rgba(0, 0, 0, 0.55);
		-webkit-backdrop-filter: blur(8px);
		backdrop-filter: blur(8px);
	}

	.qr-card {
		position: relative;
		width: min(100%, 390px);
		padding: 28px 24px 24px;
		border-radius: 24px;
		background: var(--color-bg-card);
		border: 1px solid var(--color-border);
		color: var(--color-text);
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 14px;
		box-shadow: var(--shadow-xl);
	}

	.qr-close-btn {
		position: absolute;
		top: 14px;
		right: 14px;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		border: 1px solid var(--color-border);
		background: var(--control-surface);
		color: var(--color-text);
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
	}

	.qr-close-btn:hover {
		background: var(--control-surface-hover);
	}

	.qr-title {
		margin: 0;
		font-family: var(--font-accent);
		font-size: 1.35rem;
		font-weight: 800;
		padding-inline: 36px;
	}

	.qr-subtitle {
		margin: 0;
		font-size: 0.92rem;
		line-height: 1.45;
		color: var(--color-text-muted);
	}

	.qr-frame {
		width: 220px;
		height: 220px;
		padding: 10px;
		border-radius: var(--radius-lg);
		background: #ffffff;
		display: flex;
		align-items: center;
		justify-content: center;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		touch-action: none;
		box-shadow: var(--shadow-md);
	}

	.qr-image {
		width: 100%;
		height: 100%;
		display: block;
		pointer-events: none;
	}

	.qr-actions {
		width: 100%;
		padding-top: 12px;
		border-top: 1px solid var(--color-border);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
	}

	.qr-actions__label {
		font-size: 0.85rem;
		color: var(--color-text-muted);
	}

	.qr-actions__apply {
		width: 100%;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
	}

	.qr-actions__email {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		padding: 6px 12px;
		border-radius: var(--radius-md);
		color: var(--color-primary);
		font-weight: 700;
		font-size: 0.92rem;
	}

	.qr-actions__email:hover {
		background: var(--control-surface);
	}
</style>
