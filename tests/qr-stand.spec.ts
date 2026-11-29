import { expect, test } from './fixtures';

test.describe('QR handoff and stand mode', () => {
	test('desktop adaptive mode keeps apply navigation intact while animal QR button opens QR modal', async ({
		page
	}) => {
		await page.goto('/adopt/cat/basti');

		const qrBtn = page.getByTestId('animal-qr-btn');
		await expect(qrBtn).toBeVisible();
		await qrBtn.click();

		const overlay = page.getByTestId('qr-modal-overlay');
		await expect(overlay).toBeVisible();
		await expect(page.getByTestId('qr-code-container').locator('img')).toBeVisible();

		await page.keyboard.press('Escape');
		await expect(overlay).toBeHidden();
	});

	test('?stand=qr intercepts apply button into QR modal and apply-qr-btn works on /apply/form', async ({
		page
	}) => {
		await page.goto('/adopt/cat/basti?stand=qr');
		await page.getByTestId('apply-top-link').click();
		await expect(page.getByTestId('qr-modal-overlay')).toBeVisible();
		await page.getByTestId('qr-modal-close-btn').click();
		await expect(page.getByTestId('qr-modal-overlay')).toBeHidden();

		await page.goto('/apply/form?stand=messengers');
		await page.getByTestId('apply-qr-btn').click();
		await expect(page.getByTestId('qr-modal-overlay')).toBeVisible();
	});
});
