// ABOUTME: End-to-end checks of the front page's Pinned Post section against the real database: whole intro, link on,
// ABOUTME: green title band, placement for the viewport, and that the old Listening section is gone.

const { test, expect } = require('@playwright/test');

const section = (page, title) => page.locator('section', { has: page.getByRole('heading', { name: title, exact: true }) });
const style = (locator, property) => locator.evaluate((element, name) => getComputedStyle(element)[name], property);

/** Opens the front page and returns the pinned post the server rendered it with, skipping the test when there is none. */
async function openWithPinnedPost(page, request) {
    const response = await request.get('/');
    expect(response.ok()).toBe(true);
    const nextData = (await response.text()).match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
    expect(nextData).not.toBeNull();
    const { pinnedPost } = JSON.parse(nextData[1]).props.pageProps;
    test.skip(!pinnedPost, 'no post is pinned in this database');
    await page.goto('/');
    return pinnedPost;
}

test('the Pinned Post section shows the whole intro and links to the post', async ({ page, request }) => {
    const pinnedPost = await openWithPinnedPost(page, request);

    const pinned = section(page, 'Pinned Post');
    await expect(pinned).toBeVisible({ timeout: 30000 });
    await expect(pinned.getByRole('heading', { name: 'Pinned Post', level: 2 })).toBeVisible();

    const shown = await pinned.getByTestId('pinned-post-section-intro').evaluate((element) => element.textContent.trim());
    const whole = await page.evaluate((intro) => new DOMParser().parseFromString(intro, 'text/html').body.textContent.trim(), pinnedPost.intro);
    expect(shown).toBe(whole);

    if (pinnedPost.body) {
        const href = await pinned.getByTestId('pinned-post-section-continue').getAttribute('href');
        expect(href).toContain(String(pinnedPost.entryId));
    }
});

test('the section title sits on the green band', async ({ page, request }) => {
    await openWithPinnedPost(page, request);

    const pinned = section(page, 'Pinned Post');
    await expect(pinned).toBeVisible({ timeout: 30000 });
    expect(await style(pinned.getByTestId('page-section-title-container'), 'backgroundColor')).toBe('rgb(51, 255, 51)');
    expect(await style(pinned.getByTestId('page-section-title'), 'color')).toBe(await style(pinned, 'backgroundColor'));
});

test('the headline link is drawn in the heading colour, not as a body link', async ({ page, request }) => {
    await openWithPinnedPost(page, request);

    const pinned = section(page, 'Pinned Post');
    await expect(pinned).toBeVisible({ timeout: 30000 });
    const headline = pinned.getByTestId('post-title');
    const link = headline.getByRole('link');
    expect(await style(link, 'color')).toBe(await style(headline, 'color'));
    expect(await style(link, 'textDecorationLine')).toBe('none');
});

test('the section is placed for the viewport', async ({ page, request }, testInfo) => {
    await openWithPinnedPost(page, request);

    const github = section(page, 'Recent Github Activity');
    const pinned = section(page, 'Pinned Post');
    const previous = section(page, 'Previously');
    await expect(pinned).toBeVisible({ timeout: 30000 });
    await expect(github).toBeVisible({ timeout: 30000 });
    await expect(previous).toBeVisible({ timeout: 30000 });

    const [g, n, p] = await Promise.all([github, pinned, previous].map((s) => s.boundingBox()));
    if (testInfo.project.name === 'desktop') {
        expect(g.x).toBeLessThan(n.x);
        expect(n.x).toBeLessThan(p.x);
        // The columns share a row, so the Pinned Post panel is as tall as its neighbours.
        expect(Math.abs(n.height - g.height)).toBeLessThanOrEqual(1);
        expect(Math.abs(n.height - p.height)).toBeLessThanOrEqual(1);
    } else {
        // Mobile stacks the pinned post first, then Previously, then GitHub.
        expect(n.y).toBeLessThan(p.y);
        expect(p.y).toBeLessThan(g.y);
    }
});

test('the front page has no Listening section', async ({ page }) => {
    await page.goto('/');
    await expect(section(page, 'Previously')).toBeVisible({ timeout: 30000 });
    await expect(page.getByRole('heading', { name: 'Listening', exact: true })).toHaveCount(0);
});
