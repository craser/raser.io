// ABOUTME: End-to-end checks of the modal dialogs (issue #116) in a real browser, which jsdom can't model:
// ABOUTME: the page behind is inert, Tab stays inside, Escape closes, and focus returns to the opener.

const { test, expect } = require('@playwright/test');

async function openAskFromKeyboard(page) {
    await page.goto('/');
    const askButton = page.getByTestId('ask-button');
    await expect(askButton).toBeVisible({ timeout: 30000 });
    await askButton.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Ask' });
    await expect(dialog).toBeVisible();
    return { askButton, dialog };
}

test('Ask opens as a named modal dialog with focus in its question box', async ({ page }) => {
    const { dialog } = await openAskFromKeyboard(page);
    await expect(dialog).toHaveJSProperty('open', true);
    expect(await dialog.evaluate(d => d.matches(':modal'))).toBe(true);
    await expect(page.getByTestId('ask-input')).toBeFocused();
});

test('Tab and Shift+Tab never reach the page behind the open dialog', async ({ page }) => {
    // Past the dialog's last control the browser moves focus out to its own toolbar (document.body, as the
    // page sees it) rather than wrapping; the page behind is inert, so nothing on it can take focus.
    const { dialog } = await openAskFromKeyboard(page);
    for (const key of ['Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
        await page.keyboard.press(key);
        const focusOk = await dialog.evaluate(d => d.contains(document.activeElement) || document.activeElement === document.body);
        expect(focusOk, `focus after ${key}`).toBe(true);
    }
});

test('Escape closes the dialog and returns focus to the button that opened it', async ({ page }) => {
    const { askButton, dialog } = await openAskFromKeyboard(page);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(askButton).toBeFocused();
});

test('the close button is visible at desktop width and closes the dialog', async ({ page }) => {
    const { askButton, dialog } = await openAskFromKeyboard(page);
    const close = dialog.getByRole('button', { name: 'Close' });
    await expect(close).toBeVisible();
    await close.click();
    await expect(dialog).toHaveCount(0);
    await expect(askButton).toBeFocused();
});
