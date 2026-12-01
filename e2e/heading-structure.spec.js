// ABOUTME: End-to-end check of each page's heading outline (issue #121): exactly one h1, naming the page,
// ABOUTME: and no skipped levels (an h3 needs an h2 before it), so screen-reader users can navigate by heading.

const { test, expect } = require('@playwright/test');

/** The page's headings, in document order, outside any open dialog, as [level, name]. */
async function headings(page) {
    return page.evaluate(() => [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')]
        .filter(h => !h.closest('dialog') && h.checkVisibility({ visibilityProperty: true }) !== false)
        .map(h => [Number(h.tagName[1]), (h.getAttribute('aria-label') || h.textContent).trim()]));
}

function skippedLevels(outline) {
    return outline.filter(([level], i) => i > 0 && level > outline[i - 1][0] + 1);
}

async function expectGoodOutline(page, h1Name) {
    const outline = await headings(page);
    const h1s = outline.filter(([level]) => level === 1);
    expect(h1s, JSON.stringify(outline)).toHaveLength(1);
    expect(h1s[0][1]).toMatch(h1Name);
    expect(outline[0][0], 'the first heading is the h1').toBe(1);
    expect(skippedLevels(outline), JSON.stringify(outline)).toEqual([]);
}

test('the home page: the site name, then its sections', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('post-title').first()).toBeVisible({ timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await expectGoodOutline(page, /DeathB4Decaf/);
});

test('a post page: the post title is the h1', async ({ page, request }) => {
    const response = await request.get('/api/entries/latest/0?pageSize=1');
    const [post] = await response.json();
    await page.goto(`/archive/${post.entryId}`);
    await expect(page.getByTestId('post-title').first()).toBeVisible({ timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await expectGoodOutline(page, post.title);
});

test('the archive: the site name, then each post', async ({ page }) => {
    await page.goto('/archive');
    await expect(page.getByTestId('post-title').first()).toBeVisible({ timeout: 30000 });
    await expectGoodOutline(page, /DeathB4Decaf/);
});

test('a tag page: "Posts tagged <tag>" is the h1', async ({ page }) => {
    await page.goto('/tags/cycling');
    await expect(page.getByTestId('post-title').first()).toBeVisible({ timeout: 30000 });
    await expectGoodOutline(page, /Posts tagged cycling/);
});

test('/links: an h1, and its links in <main>', async ({ page }) => {
    await page.goto('/links');
    await expectGoodOutline(page, /Links/);
    await expect(page.getByRole('main').getByRole('link').first()).toBeVisible();
});
