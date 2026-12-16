import { test, expect } from '@playwright/test';

// Phase 1 end-to-end: zine QR -> /system-override -> serial -> email -> data drop -> downloads.
// The webServer in playwright.config.ts runs with AUTH_PASSWORD=TEST-0000-E2E0.
const SERIAL = 'TEST0000E2E0';

test.describe('Phase 1 zine journey', () => {
  test('downloads are locked before the serial is entered', async ({ page, request }) => {
    const res = await request.get('/UNCUT_PUZZLE.pdf', { maxRedirects: 0 });
    expect(res.status()).toBe(302);
    expect(res.headers()['location']).toBe('/system-override');

    await page.goto('/secure-data-drop-page');
    await expect(page.locator('.download-box')).toBeHidden();
    await expect(page.locator('#terminal-section')).toBeVisible();
  });

  test('serial + email unlocks the data drop', async ({ page }) => {
    await page.route('**/api/emails/collect', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' })
    );

    await page.goto('/system-override');
    const serial = page.locator('#serialKey');
    await expect(serial).toBeVisible({ timeout: 10000 }); // after the 2s tourism glitch

    await serial.fill('1111-2222-3333');
    await page.locator('#keyBtn').click();
    await expect(page.locator('#errorMessage')).toContainText('INVALID SERIAL');

    await serial.fill(SERIAL);
    await expect(serial).toHaveValue('TEST-0000-E2E0');
    await page.locator('#keyBtn').click();

    const email = page.locator('#commsLink');
    await expect(email).toBeVisible();
    await email.fill('reader@example.com');
    await page.locator('#submitBtn').click();

    await expect(page.locator('#successMessage')).toBeVisible();
    await page.waitForURL('**/secure-data-drop-page');

    await expect(page.locator('.download-box')).toBeVisible();
    await expect(page.locator('#terminal-section')).toBeHidden();

    // Until the commissioned files are in public/, verified readers get the pending page.
    const zip = await page.request.get('/SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip');
    expect([200, 503]).toContain(zip.status());
  });

  test('held-back Phase 1.5 module shows the held-back page', async ({ page }) => {
    const res = await page.goto('/nova-classified-archive');
    expect(res?.status()).toBe(403);
    await expect(page.getByText('HELD BACK MODULE')).toBeVisible();
  });

  test('tuning the scanner to the Uncut Puzzle code opens Phase 1.5 early', async ({ page }) => {
    // Without the serial the scanner has no receiver licence.
    await page.goto('/ollies-radio-scanner');
    await page.locator('#freq-slider').fill('1049');
    await expect(page.locator('#transmission-output')).toContainText('RECEIVER UNLICENSED');

    const verify = await page.request.post('/api/verify', { data: { code: 'TEST-0000-E2E0' } });
    expect((await verify.json()).success).toBe(true);
    expect((await page.request.get('/studio-zine-solutions')).status()).toBe(403);

    await page.goto('/ollies-radio-scanner');
    await page.locator('#freq-slider').fill('1049');
    await expect(page.locator('#radio-body')).toHaveClass(/locked-in/);
    await expect(page.locator('#transmission-output')).toContainText('FOUR CORNERS RADIO', {
      timeout: 10000,
    });

    expect((await page.request.get('/studio-zine-solutions')).status()).toBe(200);
  });
});
