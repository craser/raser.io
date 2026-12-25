// ABOUTME: End-to-end checks that a post's hero image opens large in a modal on the post's own page, like its attachments,
// ABOUTME: that it's drawn where it always was, and that heroes in the /archive listing stay plain images.

const { test, expect } = require('@playwright/test');

const POST_WITH_HERO = '/archive/4';

test('clicking the hero opens it large, and Escape closes it and returns focus', async ({ page }) => {
    await page.goto(POST_WITH_HERO);
    const hero = page.locator('article').getByTestId('view-image');
    await expect(hero).toBeVisible({ timeout: 30000 });
    const drawn = await hero.locator('img').boundingBox();
    const article = await page.locator('article').first().boundingBox();
    // Full width: edge to edge across the post, give or take its border.
    expect(Math.abs(drawn.width - article.width)).toBeLessThanOrEqual(4);

    // The button only works once the page has hydrated.
    const dialog = page.getByTestId('modal');
    await expect(async () => {
        await hero.click();
        await expect(dialog).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 30000 });
    const large = dialog.getByTestId('full-size-image');
    await expect.poll(() => large.evaluate(img => img.naturalWidth), { timeout: 30000 }).toBeGreaterThan(0);

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(hero).toBeFocused();
});

test('hero images in the /archive listing do not open large', async ({ page }) => {
    await page.goto('/archive');
    await expect(page.locator('article img.titleimage').first()).toBeVisible({ timeout: 30000 });
    await expect(page.locator('article').getByTestId('view-image')).toHaveCount(0);
});
