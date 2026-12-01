// ABOUTME: End-to-end check (issue #125) that no page exposes an unnamed icon to screen readers: every <svg> is
// ABOUTME: either hidden (aria-hidden) or named. Covers the main pages and the Search and Ask dialogs.

const { test, expect } = require('@playwright/test');

/** The <svg>s a screen reader could reach with no name: not aria-hidden, no aria-label(ledby), no <title>. */
async function exposedUnnamedIcons(page) {
    return page.evaluate(() => [...document.querySelectorAll('svg')]
        .filter(svg => !svg.closest('[aria-hidden="true"]') && !svg.closest('nextjs-portal'))
        .filter(svg => !svg.getAttribute('aria-label') && !svg.getAttribute('aria-labelledby') && !svg.querySelector(':scope > title'))
        .map(svg => `${svg.getAttribute('class') || 'svg'} in ${svg.parentElement?.outerHTML.slice(0, 80)}`));
}

async function settle(page) {
    await expect(page.getByTestId('post-title').first()).toBeVisible({ timeout: 30000 });
    await page.waitForLoadState('networkidle');
}

test('the home page exposes no unnamed icons', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    expect(await exposedUnnamedIcons(page)).toEqual([]);
});

test('a post page exposes no unnamed icons', async ({ page, request }) => {
    const response = await request.get('/api/entries/latest/0?pageSize=2');
    const posts = await response.json();
    await page.goto(`/archive/${posts[1].entryId}`);
    await settle(page);
    expect(await exposedUnnamedIcons(page)).toEqual([]);
});

test('/links exposes no unnamed icons', async ({ page }) => {
    await page.goto('/links');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await exposedUnnamedIcons(page)).toEqual([]);
});

test('the Search and Ask dialogs expose no unnamed icons', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await page.getByTestId('search-button').first().click();
    await expect(page.getByRole('dialog', { name: 'Search posts' })).toBeVisible();
    expect(await exposedUnnamedIcons(page)).toEqual([]);
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();

    await page.getByTestId('ask-button').click();
    await expect(page.getByRole('dialog', { name: 'Ask' })).toBeVisible();
    expect(await exposedUnnamedIcons(page)).toEqual([]);
});
