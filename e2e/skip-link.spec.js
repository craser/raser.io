// ABOUTME: End-to-end check of the "Skip to content" link (issue #122): the first Tab shows it, and following it
// ABOUTME: moves focus into <main>, so the next Tab reaches the content rather than the header's controls.

const { test, expect } = require('@playwright/test');

/**
 * Presses Tab from the very top of the document, as a reader does on a fresh page load. Under `next dev`, the
 * Next.js dev overlay (<nextjs-portal>) grabs focus when it pops up an issue, e.g. a failed image request; it
 * isn't in production builds, so start from a known point rather than wherever it left focus.
 */
async function tabIntoPage(page) {
    // Put focus at the very top of the document, as on a fresh page load, then Tab from there.
    await page.evaluate(() => {
        const top = document.createElement('div');
        top.tabIndex = -1;
        top.setAttribute('data-test-focus-start', '');
        document.body.prepend(top);
        top.focus();
    });
    await page.keyboard.press('Tab');
    await page.evaluate(() => document.querySelector('[data-test-focus-start]')?.remove());
}

for (const path of ['/', '/archive', '/links']) {
    test(`${path}: the first Tab shows "Skip to content", and Enter skips the header`, async ({ page }) => {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        const skip = page.getByRole('link', { name: 'Skip to content' });
        if (path === '/links') {
            // /links has no site header to skip, so it has no skip link.
            await expect(skip).toHaveCount(0);
            return;
        }

        await tabIntoPage(page);
        await expect(skip).toBeFocused();
        await expect(skip).toBeInViewport();

        await page.keyboard.press('Enter');
        const main = page.getByRole('main');
        await expect(main).toBeFocused();

        await page.keyboard.press('Tab');
        expect(await main.evaluate(m => m.contains(document.activeElement))).toBe(true);
    });
}

test('the skip link is out of sight until it has focus', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Skip to content' })).not.toBeInViewport();
});
