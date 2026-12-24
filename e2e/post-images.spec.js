// ABOUTME: End-to-end check that every image on a post with many attachments is really drawn, not shown as broken.
// ABOUTME: Covers the title image, background and attachment thumbnails, that resized copies load, and none from Vercel.

const { test, expect } = require('@playwright/test');

/** An old trip report with 14 photos: its title image and 13 attachments. */
const POST_WITH_MANY_IMAGES = '/archive/4';

test('every image on a post is drawn, without asking Vercel to resize any', async ({ page }) => {
    const vercelResizes = [];
    const resizedCopies = [];
    page.on('request', request => {
        if (request.url().includes('/_next/image')) {
            vercelResizes.push(request.url());
        }
    });
    page.on('response', response => {
        if (response.url().includes('b-cdn.net/resized/')) {
            resizedCopies.push(response);
        }
    });
    await page.goto(POST_WITH_MANY_IMAGES);
    const images = page.locator('main img');
    await expect(images.first()).toBeVisible({ timeout: 30000 });
    expect(await images.count()).toBeGreaterThan(10);

    for (const image of await images.all()) {
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate(img => img.naturalWidth), { timeout: 30000 }).toBeGreaterThan(0);
    }
    expect(vercelResizes).toEqual([]);
    // A missing copy falls back to the original, so the images being drawn does not show that the copies exist.
    expect(resizedCopies.length).toBeGreaterThan(0);
    const failed = resizedCopies.filter(response => !response.ok() && response.status() !== 304);
    expect(failed.map(response => `${response.status()} ${response.url()}`)).toEqual([]);
});
