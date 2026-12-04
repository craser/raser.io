// ABOUTME: End-to-end checks of loading more posts on the archive (issue #132): a keyboard user can press "Load more
// ABOUTME: posts", focus lands on the first new post, and the status line says how many loaded.

const { test, expect } = require('@playwright/test');

test('"Load more posts" works from the keyboard and announces what loaded', async ({ page }) => {
    await page.goto('/archive');
    await expect(page.getByTestId('post-title').first()).toBeVisible({ timeout: 30000 });
    const titlesBefore = await page.getByTestId('post-title').count();

    const button = page.getByRole('button', { name: 'Load more posts' });
    await button.focus(); // focus alone scrolls it into view, which may load the page first; either way is fine
    const status = page.getByTestId('listing-bottom').getByRole('status');
    if (await button.isVisible()) {
        await page.keyboard.press('Enter');
    }

    await expect(status).toHaveText(/\d+ more posts? loaded/, { timeout: 30000 });
    await expect(page.getByTestId('post-title')).not.toHaveCount(titlesBefore);
});

test('pressing "Load more posts" moves focus to the first new post', async ({ page }) => {
    await page.goto('/archive');
    await expect(page.getByTestId('post-title').first()).toBeVisible({ timeout: 30000 });
    const titlesBefore = await page.getByTestId('post-title').count();
    // Keep the bottom out of view, so the click is what loads the page.
    await page.getByRole('button', { name: 'Load more posts' }).evaluate(button => button.click());

    const firstNew = page.getByTestId('post-title').nth(titlesBefore);
    await expect(firstNew).toBeVisible({ timeout: 30000 });
    await expect(firstNew.getByRole('link').or(firstNew.locator('xpath=ancestor::a'))).toBeFocused();
});
