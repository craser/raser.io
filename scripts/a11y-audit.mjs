// ABOUTME: Runs axe-core (WCAG 2.2 AA + best-practice rules) over the site's main pages and reports violations.
// ABOUTME: Used to measure accessibility work against docs/accessibility/baseline-2026-11-30.md.

/*
 * Usage:
 *   node scripts/a11y-audit.mjs [baseUrl] [--json out.json]
 *
 *   baseUrl defaults to https://raser.io. Point it at http://localhost:3000 to audit a dev server.
 *
 * Each page is loaded in a desktop and a mobile viewport, given a few seconds for client-side
 * sections (GitHub, Listening) to arrive, then checked with axe. Prints a table of violation
 * counts (rules failed, and elements affected) per page, and with --json writes the full results.
 */
import { chromium, devices } from '@playwright/test';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const AXE_PATH = require.resolve('axe-core/axe.min.js');

export const PAGES = ['/', '/archive/3419', '/archive', '/tags/cycling', '/links'];
const VIEWPORTS = {
    desktop: devices['Desktop Chrome'],
    mobile: devices['Pixel 7'],
};
const RULE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const SETTLE_MS = 4000;

function parseArgs(argv) {
    const args = { baseUrl: 'https://raser.io', jsonPath: null };
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--json') {
            args.jsonPath = argv[++i];
        } else {
            args.baseUrl = argv[i].replace(/\/$/, '');
        }
    }
    return args;
}

async function auditPage(browser, device, url) {
    const context = await browser.newContext({ ...device });
    const page = await context.newPage();
    try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
        await page.waitForTimeout(SETTLE_MS);
        await page.addScriptTag({ path: AXE_PATH });
        return await page.evaluate(async (tags) => {
            const results = await window.axe.run(document, { runOnly: tags });
            return results.violations.map(v => ({
                id: v.id,
                impact: v.impact,
                help: v.help,
                nodes: v.nodes.length,
                examples: v.nodes.slice(0, 3).map(n => n.target.join(' ')),
            }));
        }, RULE_TAGS);
    } finally {
        await context.close();
    }
}

async function main() {
    const { baseUrl, jsonPath } = parseArgs(process.argv.slice(2));
    const browser = await chromium.launch();
    const results = { baseUrl, ranAt: new Date().toISOString(), pages: {} };
    try {
        for (const path of PAGES) {
            results.pages[path] = {};
            for (const [name, device] of Object.entries(VIEWPORTS)) {
                results.pages[path][name] = await auditPage(browser, device, baseUrl + path);
            }
        }
    } finally {
        await browser.close();
    }

    console.log(`axe results for ${baseUrl} (${results.ranAt})\n`);
    for (const [path, byViewport] of Object.entries(results.pages)) {
        for (const [viewport, violations] of Object.entries(byViewport)) {
            const elements = violations.reduce((sum, v) => sum + v.nodes, 0);
            console.log(`${path} [${viewport}]: ${violations.length} rules failed, ${elements} elements`);
            for (const v of violations) {
                console.log(`    ${v.id} (${v.impact}): ${v.nodes}`);
            }
        }
    }
    if (jsonPath) {
        writeFileSync(jsonPath, JSON.stringify(results, null, 2) + '\n');
        console.log(`\nFull results written to ${jsonPath}`);
    }
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
