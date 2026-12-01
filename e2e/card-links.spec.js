// ABOUTME: End-to-end checks of the post cards (issue #124) in a real browser: each card is one link, named by its
// ABOUTME: post title alone via aria-labelledby, and keyboard focus shows the same "continue" cue as hover.

const { test, expect } = require('@playwright/test');

/** Each card link on the page (an <a aria-labelledby> wrapping its title), with the title it points at. */
async function cardLinks(page) {
    return page.evaluate(() => [...document.querySelectorAll('a[aria-labelledby]')].map(a => {
        const title = document.getElementById(a.getAttribute('aria-labelledby'));
        return {
            href: a.getAttribute('href'),
            title: title && (title.getAttribute('aria-label') || title.textContent).trim(),
            titleInside: !!title && a.contains(title),
        };
    }));
}

async function expectNamedByTitle(page, minimum) {
    const cards = await cardLinks(page);
    expect(cards.length).toBeGreaterThanOrEqual(minimum);
    for (const { href, title, titleInside } of cards) {
        expect(titleInside, `${href}'s title sits inside its link`).toBe(true);
        // The browser's own accessible name for the link is the title, not the whole card's text.
        await expect(page.locator(`a[href="${href}"][aria-labelledby]`).first()).toHaveAccessibleName(title);
    }
}

test('home: the hero and each "Previously" card are links named by their titles', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('post-title').first()).toBeVisible({ timeout: 30000 });
    await expectNamedByTitle(page, 2);
});

test('a post page: the next/previous previews are links named by their titles', async ({ page, request }) => {
    const response = await request.get('/api/entries/latest/0?pageSize=2');
    const posts = await response.json();
    await page.goto(`/archive/${posts[1].entryId}`); // the second-newest post has both a next and a previous
    // The neighbours are looked up in the browser, one at a time; wait for both.
    await expect(page.getByTestId('postPreview')).toHaveCount(2, { timeout: 30000 });
    await expectNamedByTitle(page, 2);
});

test('keyboard focus on a "Previously" card shows its "continue" cue, as hover does', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Previously' }) })
        .locator('a[aria-labelledby]').first();
    await expect(card).toBeAttached({ timeout: 30000 });
    // The cue is the card's aria-hidden "continue ›"; its opacity is what hover and focus change.
    const cue = card.locator('[aria-hidden="true"]', { hasText: 'continue' });
    await expect(cue).toHaveCSS('opacity', '0');
    await card.focus();
    await expect(cue).toHaveCSS('opacity', '1');
});
