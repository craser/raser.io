// ABOUTME: End-to-end check of WCAG 2.2's 2.5.8 Target Size (Minimum) for the targets the audit found too small
// ABOUTME: (issue #126): post tag links and the GitHub "readme" buttons must be at least 24×24 CSS pixels.

const { test, expect } = require('@playwright/test');

const MIN = 24;

/** Each matching element's size, rounded to a tenth of a pixel. */
async function sizes(page, selector) {
    return page.locator(selector).evaluateAll(els => els.map(el => {
        const r = el.getBoundingClientRect();
        return { text: el.textContent.trim().slice(0, 30), width: Math.round(r.width * 10) / 10, height: Math.round(r.height * 10) / 10 };
    }));
}

function tooSmall(list) {
    return list.filter(({ width, height }) => width < MIN || height < MIN);
}

test('tag links on a tag page are at least 24×24', async ({ page }) => {
    await page.goto('/tags/cycling');
    await expect(page.getByTestId('post-title').first()).toBeVisible({ timeout: 30000 });
    const tags = await sizes(page, '[data-testid="post-meta-info-details"] a[href^="/tags/"]');
    expect(tags.length).toBeGreaterThan(0);
    expect(tooSmall(tags)).toEqual([]);
});

test('the GitHub section\'s readme buttons are at least 24×24', async ({ page }) => {
    await page.goto('/');
    const readme = page.getByRole('button', { name: 'readme' });
    await expect(readme.first()).toBeVisible({ timeout: 30000 });
    const buttons = await readme.evaluateAll(els => els.map(el => {
        const r = el.getBoundingClientRect();
        return { text: 'readme', width: Math.round(r.width * 10) / 10, height: Math.round(r.height * 10) / 10 };
    }));
    expect(tooSmall(buttons)).toEqual([]);
});

test('keyboard focus on a readme button reveals its "readme" label, as hover does', async ({ page }) => {
    await page.goto('/');
    const readme = page.getByRole('button', { name: 'readme' }).first();
    await expect(readme).toBeVisible({ timeout: 30000 });
    const label = readme.locator('span');
    const widthOf = () => label.evaluate(el => el.getBoundingClientRect().width);
    expect(await widthOf()).toBe(0);
    await readme.focus();
    await expect.poll(widthOf).toBeGreaterThan(0);
});
