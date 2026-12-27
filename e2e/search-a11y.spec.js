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

// Whether any of the completion is painted in the given horizontal span, at the input's mid-height. Goes by what is
// hit at each pixel, since an element's bounding box ignores clipping.
async function completionShowsBetween(page, left, right) {
    return page.evaluate(([from, to]) => {
        const completion = document.querySelector('[data-testid="search-completion"]');
        const { top, height } = document.querySelector('[data-testid="search-input"]').getBoundingClientRect();
        for (let x = from; x < to; x++) {
            if (document.elementsFromPoint(x, top + height / 2).includes(completion)) return true;
        }
        return false;
    }, [left, right]);
}

test('the suggested completion stays inside the search box on a narrow screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    const input = await openSearch(page);
    const completion = page.getByTestId('search-completion');

    // Room to spare: the completion shows, inside the box.
    await input.pressSequentially('corn');
    await expect(completion).not.toBeEmpty({ timeout: 30000 });
    const box = await input.boundingBox();
    expect(await completionShowsBetween(page, box.x, box.x + box.width)).toBe(true);

    // A query that nearly fills the box, and one that overflows it and scrolls.
    for (const query of ['santa monica mo', 'santa monica mounta']) {
        await input.fill('');
        await input.pressSequentially(query);
        await expect(page.getByTestId('search-existing-query')).toHaveText(query);
        await expect(completion).not.toBeEmpty();
        const { right } = await completion.evaluate((element) => element.getBoundingClientRect().toJSON());
        expect(right).toBeGreaterThan(box.x + box.width);
        expect(await completionShowsBetween(page, box.x + box.width, 320)).toBe(false);
    }
});
