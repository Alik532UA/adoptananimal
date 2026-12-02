<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import Icon from '#lib/components/ui/Icon.svelte';
	import { ADOPTION_EMAIL } from '#lib/config.ts';
	import { settings } from '#lib/services/settings.svelte.ts';
	import { standMode, qrTriggerLabel } from '#lib/services/standMode.svelte.ts';
	import { handleEmailClick } from '#lib/utils/emailAction.ts';

	const qrLabel = $derived(qrTriggerLabel(settings.locale));
</script>

<aside class="apply__sidebar">
	<div class="glass-card apply__info-card">
		<!-- h2, not h3: the page's own h1 is directly above and nothing sits between,
			 so h3 skips a level. `heading-order` is tagged `best-practice` in axe, so the
			 WCAG-tagged sweep never ran it — Lighthouse does, and counts it against 0.95.
			 Size comes from `.info-card__title`, so nothing moves visually. -->
		<h2 class="info-card__title">
			<Icon name="idea" size="1.5rem" />
			{t('apply.process.title')}
		</h2>
		<ol class="apply__steps">
			<li>
				<span class="step-number">1</span>
				<span class="step-text">{t('apply.process.step1')}</span>
			</li>
			<li>
				<span class="step-number">2</span>
				<span class="step-text">{t('apply.process.step2')}</span>
			</li>
			<li>
				<span class="step-number">3</span>
				<span class="step-text">{t('apply.process.step3')}</span>
			</li>
			<li>
				<span class="step-number">4</span>
				<span class="step-text">{t('apply.process.step4')}</span>
			</li>
			<li>
				<span class="step-number">5</span>
				<span class="step-text">{t('apply.process.step5')}</span>
			</li>
		</ol>
	</div>

	<div class="glass-card apply__info-card apply__info-card--contact">
		<h2 class="info-card__title">
			<Icon name="email" size="1.5rem" />
			{t('apply.contact.title')}
		</h2>
		<p class="contact-text">{t('apply.contact.text')}</p>
		<!-- Stays an <a href="mailto:"> so it still works without JS; the handler
						 copies the address and offers to open the mail app instead. -->
		<div class="contact-row">
			<a
				href="mailto:{ADOPTION_EMAIL}"
				class="contact-email"
				onclick={(e) => {
					if (!standMode.handleContactClick(e)) {
						handleEmailClick(e, ADOPTION_EMAIL);
					}
				}}
				data-testid="apply-contact-email-link"
			>
				<strong>{ADOPTION_EMAIL}</strong>
			</a>
			<button
				type="button"
				class="contact-qr-btn"
				aria-label={qrLabel}
				title={qrLabel}
				data-testid="apply-qr-btn"
				onclick={() => standMode.openModal()}
			>
				<svg
					width="18"
					height="18"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<rect width="5" height="5" x="3" y="3" rx="1" />
					<rect width="5" height="5" x="16" y="3" rx="1" />
					<rect width="5" height="5" x="3" y="16" rx="1" />
					<path d="M21 16h-3a2 2 0 0 0-2 2v3" />
					<path d="M21 21v.01" />
					<path d="M12 7v3a2 2 0 0 1-2 2H7" />
					<path d="M3 12h.01" />
					<path d="M12 3h.01" />
					<path d="M12 16v.01" />
					<path d="M16 12h1" />
					<path d="M21 12v.01" />
					<path d="M12 21v-1" />
				</svg>
			</button>
		</div>
	</div>
</aside>

<style>
	.apply__sidebar {
		display: flex;
		flex-direction: column;
		gap: var(--space-xl);
	}
	.apply__info-card {
		padding: var(--space-xl);
	}
	.info-card__title {
		display: flex;
		align-items: center;
		gap: var(--space-sm);
		margin-bottom: var(--space-lg);
		font-family: var(--font-accent);
		color: var(--color-primary-on-surface);
		font-size: 1.25rem;
	}
	.apply__steps {
		list-style: none;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
	}
	.apply__steps li {
		display: flex;
		gap: var(--space-md);
		align-items: flex-start;
	}
	.step-number {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		background: var(--color-primary);
		color: white;
		border-radius: 50%;
		font-size: 0.8rem;
		font-weight: 900;
		flex-shrink: 0;
		box-shadow: var(--shadow-sm);
	}
	.step-text {
		font-size: 0.95rem;
		color: var(--color-text);
		font-weight: 500;
		line-height: 1.4;
	}
	.apply__info-card--contact {
		background: linear-gradient(
			135deg,
			var(--glass-bg),
			color-mix(in srgb, var(--color-primary) 5%, var(--glass-bg))
		);
	}
	.contact-text {
		color: var(--color-text-muted);
		font-size: 0.9rem;
		margin-bottom: var(--space-md);
	}
	.contact-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-sm);
	}
	.contact-email {
		display: block;
		font-size: 1.1rem;
		color: var(--color-primary-on-surface);
		transition: transform var(--transition-fast);
	}
	.contact-email:hover {
		transform: translateX(5px);
	}
	.contact-qr-btn {
		flex-shrink: 0;
		width: 44px;
		height: 44px;
		border-radius: var(--radius-md);
		border: 1px solid var(--color-border);
		background: var(--control-surface);
		color: var(--color-text-muted);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
	}
	.contact-qr-btn:hover,
	.contact-qr-btn:focus-visible {
		background: var(--control-surface-hover);
		color: var(--color-primary-on-surface);
	}
	.apply__sidebar {
		order: 1;
	}
</style>
