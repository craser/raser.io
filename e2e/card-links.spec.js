// ABOUTME: End-to-end checks of the post cards (issue #124) in a real browser: each card's link is its title alone, so
// ABOUTME: the link's name is all of its visible text (WCAG 2.5.3), yet a click anywhere on the card still opens the post,
// ABOUTME: and keyboard focus shows the same "continue" cue as hover.

const { test, expect } = require('@playwright/test');

const AXE_PATH = require.resolve('axe-core/axe.min.js');

/** Each card link on the page: a link inside a post title heading, with its href, name and visible text. */
async function titleLinks(page) {
    return page.evaluate(() => [...document.querySelectorAll('[data-testid="post-title"] a')].map(a => ({
        href: a.getAttribute('href'),
        label: a.getAttribute('aria-label'),
        text: a.textContent.trim(),
    })));
}

async function expectTitleLinks(page, minimum) {
    const links = await titleLinks(page);
    expect(links.length).toBeGreaterThanOrEqual(minimum);
    for (const { href, label, text } of links) {
        expect(text, `${href}'s visible text is its title`).toBe(label);
    }
    // No link wraps a whole card any more.
    expect(await page.locator('a[aria-labelledby]').count()).toBe(0);
}

/** axe's Label in Name rule (WCAG 2.5.3), which a whole-card link named by its title alone fails. */
async function expectLabelInName(page) {
    await page.addScriptTag({ path: AXE_PATH });
    // The Next.js dev overlay's own button (nextjs-portal) only exists in development; leave it out.
    const { violations } = await page.evaluate(() => window.axe.run({ exclude: [['nextjs-portal']] }, {
        runOnly: ['label-content-name-mismatch'],
    }));
    expect(violations.flatMap(v => v.nodes.map(n => n.target.join(' ')))).toEqual([]);
}

/**
 * Each title scrambles as it first scrolls into view, and while it does its visible text isn't its title. Asking for
 * reduced motion turns that off, so the checks see the titles as they settle.
 */
test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
});

/** Clicks the page where `locator` is drawn: what's there gets the click, as for a person with a mouse. */
async function clickWhereDrawn(page, locator) {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test('home: the hero and "Previously" cards link their titles alone', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('post-title').first()).toBeVisible({ timeout: 30000 });
    await expectTitleLinks(page, 2);
    await expectLabelInName(page);
});

test('a post page: the next/previous previews link their titles alone', async ({ page, request }) => {
    const response = await request.get('/api/entries/latest/0?pageSize=2');
    const posts = await response.json();
    await page.goto(`/archive/${posts[1].entryId}`); // the second-newest post has both a next and a previous
    // The neighbours are looked up in the browser, one at a time; wait for both.
    await expect(page.getByTestId('postPreview')).toHaveCount(2, { timeout: 30000 });
    await expectTitleLinks(page, 2);
    await expectLabelInName(page);
});

test('a click on the hero, away from its title, opens the post', async ({ page }) => {
    await page.goto('/');
    const link = page.getByRole('heading', { level: 2 }).first().getByRole('link');
    await expect(link).toBeVisible({ timeout: 30000 });
    const href = await link.getAttribute('href');
    await clickWhereDrawn(page, page.getByTestId('hero-continue'));
    await expect(page).toHaveURL(new RegExp(`${href}$`));
});

test('a click on a "Previously" card\'s date opens the post', async ({ page }) => {
    await page.goto('/');
    const section = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Previously' }) });
    const card = section.locator('[data-testid="post-title"]').first().locator('xpath=..');
    const link = card.getByRole('link');
    await expect(link).toBeAttached({ timeout: 30000 });
    const href = await link.getAttribute('href');
    await clickWhereDrawn(page, card.getByText(/min/i).first());
    await expect(page).toHaveURL(new RegExp(`${href}$`));
});

test('keyboard focus on a "Previously" card shows its "continue" cue, as hover does', async ({ page }) => {
    await page.goto('/');
    const section = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Previously' }) });
    const card = section.locator('[data-testid="post-title"]').first().locator('xpath=..');
    const link = card.getByRole('link');
    await expect(link).toBeAttached({ timeout: 30000 });
    // The cue is the card's aria-hidden "continue ›"; its opacity is what hover and focus change.
    const cue = card.locator('[aria-hidden="true"]', { hasText: 'continue' });
    await expect(cue).toHaveCSS('opacity', '0');
    await link.focus();
    await expect(cue).toHaveCSS('opacity', '1');
});
