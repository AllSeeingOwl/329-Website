import { test, expect } from '@playwright/test';
import * as path from 'path';

const TRANSCRIPT = `[FREQUENCY: 104.9 FM // FOUR CORNERS RADIO TRANSMISSION]

OLLIE RADIAN: "Stay tuned, groovy cats! Team Rabbit holds the Frequency!"`;

test.describe('Radio Scanner E2E', () => {
  test.beforeEach(async ({ page }) => {
    // Intercept requests to serve local files as the server is not reliable in this environment
    await page.route('**/ollies-radio-scanner.html', async (route) => {
      const filePath = path.join(__dirname, '..', 'public', 'ollies-radio-scanner.html');
      await route.fulfill({
        contentType: 'text/html',
        path: filePath,
      });
    });

    await page.route('**/radio_scanner_utils.js', async (route) => {
      const filePath = path.join(__dirname, '..', 'public', 'radio_scanner_utils.js');
      await route.fulfill({
        contentType: 'application/javascript',
        path: filePath,
      });
    });

    // The code is checked server-side: answer like /api/radio/tune would for a licensed reader.
    await page.route('**/api/radio/tune', async (route) => {
      const { frequency } = route.request().postDataJSON();
      const body =
        frequency === '104.9'
          ? { status: 'locked_in', transcript: TRANSCRIPT, audioUrl: '/104_9_PIRATE_INTERCEPT.mp3' }
          : { status: 'static' };
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
    });

    await page.goto('/ollies-radio-scanner.html');
  });

  test('should display initial state', async ({ page }) => {
    const display = page.locator('#freq-display');
    const output = page.locator('#transmission-output');

    await expect(display).toHaveText('88.0');
    await expect(output).toContainText('[SCANNING FREQUENCIES...]');
  });

  test('should update frequency when slider moves', async ({ page }) => {
    const slider = page.locator('#freq-slider');
    const display = page.locator('#freq-display');

    await slider.fill('920');
    await expect(display).toHaveText('92.0');
  });

  test('should lock in and decrypt message at 104.9', async ({ page }) => {
    const slider = page.locator('#freq-slider');
    const display = page.locator('#freq-display');
    const output = page.locator('#transmission-output');
    const radioBody = page.locator('#radio-body');

    await slider.fill('1049');

    await expect(display).toHaveText('104.9');
    await expect(radioBody).toHaveClass(/locked-in/);

    // The server's transcript is typed out, so wait for all of it
    await expect(output).toHaveText(TRANSCRIPT, { timeout: 25000 }); // Explicit wait increased for typewriter animation stability
  });

  test('should return to static when tuned away from 104.9', async ({ page }) => {
    const slider = page.locator('#freq-slider');
    const radioBody = page.locator('#radio-body');
    const output = page.locator('#transmission-output');

    // First tune in
    await slider.fill('1049');
    await expect(radioBody).toHaveClass(/locked-in/);

    // Then tune away
    await slider.fill('1080');
    await expect(radioBody).not.toHaveClass(/locked-in/);
    await expect(output).toHaveClass(/anim-shake/);

    const text = await output.innerText();
    expect(text).not.toContain('FOUR CORNERS RADIO TRANSMISSION');
    expect(text.length).toBeGreaterThan(0);
  });

  test('should allow vertical page scrolling when message is displayed at 104.9', async ({
    page,
  }) => {
    const slider = page.locator('#freq-slider');
    const radioBody = page.locator('#radio-body');

    // Set viewport size to ensure content height exceeds viewport
    await page.setViewportSize({ width: 375, height: 600 });

    await slider.fill('1049');
    await expect(radioBody).toHaveClass(/locked-in/);

    // Verify computed overflow style on body is not hidden
    const overflowY = await page.evaluate(() => window.getComputedStyle(document.body).overflowY);
    expect(overflowY).not.toBe('hidden');

    // Verify that the page is scrollable vertically
    const isScrollable = await page.evaluate(
      () =>
        document.documentElement.scrollHeight > window.innerHeight ||
        document.body.scrollHeight > window.innerHeight
    );
    expect(isScrollable).toBe(true);

    // Perform scrolling down and verify window scrollY changes
    await page.evaluate(() => window.scrollTo(0, 300));
    const scrollY = await page.evaluate(() => window.scrollY);
    expect(scrollY).toBeGreaterThan(0);
  });
});
