// ABOUTME: End-to-end check that post HTML shown on the listings passes axe's frame-title and empty-table-header rules
// ABOUTME: (issue #133): untitled iframes and empty table headers in older posts are fixed as they render.

const { test, expect } = require('@playwright/test');

const AXE_PATH = require.resolve('axe-core/axe.min.js');

for (const url of ['/archive', '/tags/cycling']) {
    test(`${url}: every iframe has a title and no table header is empty`, async ({ page }) => {
        await page.goto(url);
        await expect(page.getByTestId('post-title').first()).toBeVisible({ timeout: 30000 });
        await page.addScriptTag({ path: AXE_PATH });
        const { violations } = await page.evaluate(() => window.axe.run(document, {
            runOnly: ['frame-title', 'empty-table-header'],
        }));
        expect(violations.flatMap(v => v.nodes.map(n => `${v.id}: ${n.target.join(' ')}`))).toEqual([]);
    });
}
