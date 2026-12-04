// ABOUTME: End-to-end checks of search's screen-reader wiring (issue #118) in a real browser: the search box is a
// ABOUTME: combobox over a listbox of result links, the arrows move aria-activedescendant, Enter opens the selection,
// ABOUTME: and Tab only stays in the box to accept a completion.

const { test, expect } = require('@playwright/test');

async function openSearch(page) {
    await page.goto('/');
    await expect(page.getByTestId('post-title').first()).toBeVisible({ timeout: 30000 });
    await page.getByTestId('search-button').first().click();
    const input = page.getByRole('combobox', { name: 'Search posts' });
    await expect(input).toBeFocused();
    return input;
}

test('typing announces the match count, and the arrows select results by aria-activedescendant', async ({ page }) => {
    const input = await openSearch(page);
    const status = page.getByRole('status');
    await expect(status).toHaveText(/awaiting input/i);

    await input.pressSequentially('cornering');
    const listbox = page.getByRole('listbox', { name: 'Search results' });
    await expect(listbox.getByRole('option').first()).toBeVisible({ timeout: 30000 });
    await expect(status).toHaveText(/^\d+ match(es)?$/i);
    await expect(input).toHaveAttribute('aria-expanded', 'true');

    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    const second = listbox.getByRole('option').nth(1);
    await expect(input).toHaveAttribute('aria-activedescendant', await second.getAttribute('id'));
    await expect(second).toHaveAttribute('aria-selected', 'true');
    await expect(input).toBeFocused();
});

test('Enter opens the selected result', async ({ page }) => {
    const input = await openSearch(page);
    await input.pressSequentially('cornering');
    const first = page.getByRole('option').first();
    await expect(first).toBeVisible({ timeout: 30000 });
    const href = await first.getAttribute('href');

    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${href}$`));
});

test('Enter with no matches does nothing, and says so', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error));
    const input = await openSearch(page);
    await input.pressSequentially('zzzzzqqq');
    await expect(page.getByRole('status')).toHaveText(/no matches found/i, { timeout: 30000 });
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Search posts' })).toBeVisible();
    expect(errors).toEqual([]);
});

test('Tab and Shift+Tab leave the search box when no completion is on offer (#119)', async ({ page }) => {
    const input = await openSearch(page);
    const close = page.getByRole('dialog', { name: 'Search posts' }).getByRole('button', { name: 'Close' });

    await page.keyboard.press('Shift+Tab');
    await expect(close).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(input).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(input).not.toBeFocused();
});

test('Ctrl+K opens search, and a bare / no longer does (#131)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('post-title').first()).toBeVisible({ timeout: 30000 });
    const dialog = page.getByRole('dialog', { name: 'Search posts' });

    await page.keyboard.press('/');
    await expect(dialog).toBeHidden();

    await page.keyboard.press('Control+k');
    await expect(dialog).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Search posts' })).toBeFocused();
});
