// ABOUTME: End-to-end checks of a GPX attachment's interactive map: the Attachments link opens it, its Details drawer
// ABOUTME: shows the ride's figures in either units, the elevation chart reads out points, and its links work.

const { test, expect } = require('@playwright/test');

/** A post with GPX attachments, and one of them. */
const POST_WITH_TRACKS = '/archive/3416';
const TRACK_FILE = '20210831-oth7.gpx';
const TRACK_MAP = `${POST_WITH_TRACKS}/maps/${TRACK_FILE}`;

test('a GPX attachment links to its interactive map', async ({ page }) => {
    await page.goto(POST_WITH_TRACKS);
    const link = page.getByTestId('attachment-map-link').filter({ hasText: TRACK_FILE });
    await expect(link).toBeVisible({ timeout: 30000 });

    await link.click();

    await expect(page).toHaveURL(TRACK_MAP, { timeout: 30000 });
    await expect(page.getByTestId('track-map')).toBeVisible({ timeout: 30000 });
});

test('the Details drawer shows the ride\'s figures, in imperial or metric units', async ({ page }) => {
    await page.goto(TRACK_MAP);
    const distance = page.getByTestId('track-distance');
    await expect(distance).toHaveText(/^\d+\.\d\d mi$/, { timeout: 30000 });
    await expect(page.getByTestId('track-climbing')).toHaveText(/^\d+ ft$/);
    await expect(page.getByTestId('track-duration')).toHaveText(/^\d+:\d\d:\d\d$/);

    // The switch only works once the page has hydrated.
    await expect(async () => {
        await page.getByTestId('units-metric').click();
        await expect(distance).toHaveText(/^\d+\.\d\d km$/, { timeout: 1000 });
    }).toPass({ timeout: 30000 });
    await expect(page.getByTestId('track-climbing')).toHaveText(/^\d+ m$/);
    await expect(page.getByTestId('units-metric')).toHaveAttribute('aria-pressed', 'true');
});

test('in High Contrast Mode, both unit buttons\' labels stand out from their backgrounds', async ({ page }) => {
    await page.goto(TRACK_MAP);
    const toggle = page.getByTestId('high-contrast-toggle');
    await expect(toggle).toBeVisible({ timeout: 30000 });
    await expect(async () => {
        await toggle.click();
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'high-contrast-dark', { timeout: 1000 });
    }).toPass({ timeout: 30000 });

    for (const name of ['imperial', 'metric']) {
        const colors = await page.getByTestId(`units-${name}`).evaluate(button => {
            const style = getComputedStyle(button);
            return { text: style.color, background: style.backgroundColor };
        });
        expect(colors.text, `${name}: ${JSON.stringify(colors)}`).not.toBe(colors.background);
    }
});

test('the elevation chart reads out the point chosen from the keyboard', async ({ page }) => {
    await page.goto(TRACK_MAP);
    const chart = page.getByTestId('elevation-chart');
    const readout = page.getByTestId('elevation-readout');
    await expect(chart).toBeVisible({ timeout: 30000 });

    await expect(async () => {
        await chart.focus();
        await page.keyboard.press('End');
        await expect(readout).toHaveText(/^\d+\.\d\d mi · \d+ ft · \d+:\d\d:\d\d$/, { timeout: 1000 });
    }).toPass({ timeout: 30000 });
    // End is the last point, as far along the track as the whole ride.
    const lastPointDistance = (await readout.textContent()).split(' · ')[0];
    await expect(page.getByTestId('track-distance')).toHaveText(lastPointDistance);
});

test('the elevation chart reads out the point under the pointer', async ({ page, isMobile }) => {
    test.skip(isMobile, 'touch screens have no hover');
    await page.goto(TRACK_MAP);
    const chart = page.getByTestId('elevation-chart');
    const readout = page.getByTestId('elevation-readout');
    await expect(chart).toBeVisible({ timeout: 30000 });

    const box = await chart.boundingBox();
    await expect(async () => {
        await page.mouse.move(box.x + (box.width / 2), box.y + (box.height / 2));
        await expect(readout).not.toBeEmpty({ timeout: 1000 });
    }).toPass({ timeout: 30000 });
    // A vertical line's box is zero wide, which Playwright counts as hidden, so this checks it's drawn at all.
    await expect(page.getByTestId('elevation-cursor')).toHaveCount(1);

    await page.mouse.move(box.x + (box.width / 2), box.y - 200);
    await expect(readout).toBeEmpty();
    await expect(page.getByTestId('elevation-cursor')).toHaveCount(0);
});

test('the Details drawer closes and opens again', async ({ page }) => {
    await page.goto(TRACK_MAP);
    const toggle = page.getByTestId('track-details-toggle');
    const chart = page.getByTestId('elevation-chart');
    await expect(chart).toBeVisible({ timeout: 30000 });

    await toggle.click();
    await expect(chart).toBeHidden();
    await toggle.click();
    await expect(chart).toBeVisible();
});

test('the drawer links to the GPX file and back to the post', async ({ page, request }) => {
    await page.goto(TRACK_MAP);
    const download = page.getByTestId('track-download');
    await expect(download).toBeVisible({ timeout: 30000 });
    const href = await download.getAttribute('href');
    expect(href).toMatch(new RegExp(`/${TRACK_FILE}$`));
    expect((await request.get(href)).ok()).toBe(true);

    await page.getByTestId('track-post-link').click();
    await expect(page).toHaveURL(POST_WITH_TRACKS, { timeout: 30000 });
});

test('the map page has the site\'s header, its DeathB4Decaf banner the page\'s one h1', async ({ page }) => {
    await page.goto(TRACK_MAP);
    const banner = page.getByTestId('site-banner');
    await expect(banner).toBeVisible({ timeout: 30000 });
    await expect(banner).toHaveText('DeathB4Decaf');
    expect(await banner.evaluate(b => b.tagName)).toBe('H1');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.getByTestId('site-nav')).toBeVisible();
});

test('a file the post does not have is not found', async ({ page }) => {
    const response = await page.goto(`${POST_WITH_TRACKS}/maps/not-attached.gpx`);
    expect(response.status()).toBe(404);
});
