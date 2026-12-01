// ABOUTME: End-to-end check that every page sets a document <title> naming the page (issue #115).
// ABOUTME: Screen readers announce the title on load, and it labels tabs, bookmarks and history.

const { test, expect } = require('@playwright/test');

const SITE = 'DeathB4Decaf';

test('the home page is titled with the site name', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(SITE);
});

test('the archive is titled "Archive"', async ({ page }) => {
    await page.goto('/archive');
    await expect(page).toHaveTitle(`Archive - ${SITE}`);
});

test('a post page is titled with the post title', async ({ page, request }) => {
    const response = await request.get('/api/entries/latest/0?pageSize=1');
    expect(response.ok()).toBe(true);
    const [post] = await response.json();
    await page.goto(`/archive/${post.entryId}`);
    await expect(page).toHaveTitle(`${post.title} - ${SITE}`);
});

test('a tag page names the tag', async ({ page }) => {
    await page.goto('/tags/cycling');
    await expect(page).toHaveTitle(`Posts tagged cycling - ${SITE}`);
});

test('the links page is titled "Links"', async ({ page }) => {
    await page.goto('/links');
    await expect(page).toHaveTitle(`Links - ${SITE}`);
});
