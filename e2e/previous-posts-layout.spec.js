// ABOUTME: End-to-end layout checks of the front page's "Previously" cards: every card fills the column, and a pinned
// ABOUTME: post's border and label are no taller than its card, even for a short card with no image.

const { test, expect } = require('@playwright/test');

/** Wide enough that a short intro fits on one line, which makes for the shortest card. */
const WIDE = { width: 2200, height: 1100 };

async function previousPosts(page) {
    await page.goto('/');
    const section = page.locator('section', { has: page.getByRole('heading', { name: 'Previously', level: 2 }) });
    const list = section.getByTestId('page-section-content').locator(':scope > div').first();
    await expect(list.locator(':scope > *').first()).toBeVisible({ timeout: 30000 });
    return list;
}

test('every card under "Previously" fills the column', async ({ page }) => {
    await page.setViewportSize(WIDE);
    const list = await previousPosts(page);
    const listBox = await list.boundingBox();
    // Cards use a negative margin as faux padding, so each may overhang the column by that much on each side.
    const widths = await list.locator(':scope > *').evaluateAll(cards => cards.map(card => {
        const style = getComputedStyle(card);
        return card.getBoundingClientRect().width + parseFloat(style.marginLeft) + parseFloat(style.marginRight);
    }));
    for (const width of widths) {
        expect(Math.abs(width - listBox.width)).toBeLessThanOrEqual(1);
    }
});

test('a pinned post is no taller than its card', async ({ page }) => {
    await page.setViewportSize(WIDE);
    const list = await previousPosts(page);
    const pinned = list.getByTestId('pinned-post');
    test.skip(await pinned.count() === 0, 'no post is pinned in this database');
    const label = await pinned.locator(':scope > p').evaluate(p => p.scrollHeight);
    const card = await pinned.locator(':scope > div').evaluate(content => {
        const style = getComputedStyle(content.firstElementChild);
        return content.firstElementChild.getBoundingClientRect().height
            + parseFloat(style.marginTop) + parseFloat(style.marginBottom);
    });
    expect(label).toBeLessThanOrEqual(card);
    expect((await pinned.boundingBox()).height).toBeLessThanOrEqual(card + 1);
});
