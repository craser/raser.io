// ABOUTME: End-to-end checks that Search and Ask show where keyboard focus is (issue #130) in the default theme:
// ABOUTME: the text boxes, Ask's submit button and the selected search result all draw a visible outline.

const { test, expect } = require('@playwright/test');

/** The outline the browser draws around `locator` right now, e.g. "2px solid" or "none". */
async function outlineOf(locator) {
    return locator.evaluate((el) => {
        const style = getComputedStyle(el);
        return style.outlineStyle === 'none' ? 'none' : `${style.outlineWidth} ${style.outlineStyle}`;
    });
}

test('the search box and the selected result are outlined', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('post-title').first()).toBeVisible({ timeout: 30000 });
    await page.getByTestId('search-button').first().click();
    const input = page.getByRole('combobox', { name: 'Search posts' });
    await expect(input).toBeFocused();
    expect(await outlineOf(input)).toBe('2px solid');

    await input.pressSequentially('cornering');
    const first = page.getByRole('option').first();
    await expect(first).toBeVisible({ timeout: 30000 });
    expect(await outlineOf(first)).toBe('none');
    await page.keyboard.press('ArrowDown');
    await expect(first).toHaveAttribute('aria-selected', 'true');
    expect(await outlineOf(first)).toBe('2px solid');
});

test('Ask\'s question box and submit button are outlined when focused', async ({ page }) => {
    await page.goto('/');
    const askButton = page.getByTestId('ask-button');
    await expect(askButton).toBeVisible({ timeout: 30000 });
    await askButton.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Ask' });
    const question = dialog.getByRole('textbox');
    await expect(question).toBeFocused();
    expect(await outlineOf(question)).toBe('2px solid');

    await question.fill('What bikes have I ridden?');
    await page.keyboard.press('Tab');
    const submit = dialog.getByTestId('ask-submit');
    await expect(submit).toBeFocused();
    expect(await outlineOf(submit)).toBe('2px solid');
});
