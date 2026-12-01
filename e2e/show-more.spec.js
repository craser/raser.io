// ABOUTME: End-to-end checks of the GitHub section's "more" disclosure (issue #117) in a real browser:
// ABOUTME: while closed nothing inside it takes focus, and the keyboard opens it with focus left on its summary.

const { test, expect } = require('@playwright/test');

async function gotoDisclosure(page) {
    await page.goto('/');
    const details = page.getByTestId('show-more');
    await expect(details).toBeAttached({ timeout: 30000 });
    // The section fills in from the GitHub API; wait for the repos it hides.
    await expect(details.locator('a').first()).toBeAttached({ timeout: 30000 });
    return details;
}

test('nothing inside the closed disclosure takes keyboard focus', async ({ page }) => {
    const details = await gotoDisclosure(page);
    const summary = details.locator('summary');
    await summary.focus();
    for (let i = 0; i < 6; i++) {
        await page.keyboard.press('Tab');
        const inside = await details.evaluate(d => d.contains(document.activeElement) && document.activeElement !== d.querySelector('summary'));
        expect(inside, `focus after Tab #${i + 1}`).toBe(false);
    }
});

test('Enter on the summary opens the disclosure, keeps focus there, and shows the hidden repos', async ({ page }) => {
    const details = await gotoDisclosure(page);
    const summary = details.locator('summary');
    await expect(details.locator('a').first()).toBeHidden();

    await summary.focus();
    await page.keyboard.press('Enter');

    await expect(details).toHaveJSProperty('open', true);
    await expect(summary).toBeFocused();
    await expect(summary).toHaveText(/less/);
    await expect(details.locator('a').first()).toBeVisible();

    await page.keyboard.press('Tab');
    expect(await details.evaluate(d => d.contains(document.activeElement))).toBe(true);
});
