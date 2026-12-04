# Accessibility verification, December 4, 2026

This checks the work on #115–#134 against the [baseline](baseline-2026-11-30.md), after all of it merged. It was measured on a local dev server (`npm run dev`, with the local database from `npm run devdb:pull`) at main `c7233bd`, plus the fixes in this PR. The baseline measured production, so re-run the audit there once this ships:

```bash
npm run a11y-audit -- https://raser.io --json docs/accessibility/axe-YYYY-MM-DD.json
```

## 1. axe-core violations

Same pages, viewports and rules as the baseline. Full results: [`axe-local-2026-12-04.json`](axe-local-2026-12-04.json).

| Page | Viewport | Baseline rules / elements | Now |
|---|---|---|---|
| `/` | desktop | 4 / 13 | 0 / 0 |
| `/` | mobile | 4 / 16 | 0 / 0 |
| `/archive/3419` | desktop | 4 / 7 | 0 / 0 |
| `/archive/3419` | mobile | 4 / 9 | 0 / 0 |
| `/archive` | both | 4 / 121 | 0 / 0 * |
| `/tags/cycling` | both | 3 / 100 | 0 / 0 |
| `/links` | both | 4 / 7 | 0 / 0 |

**Totals: from 23 rule failures and 501 failing elements to none.**

\* The audit's raw output lists 4–5 elements on `/archive`, all inside `nextjs-portal`, the Next.js development overlay. It appeared because one post's route map fails to load (see below). The overlay doesn't exist in production.

## 2. End-to-end tests

`npx playwright test`, desktop (Chrome) and mobile (Pixel 7): **92 of 124 pass**. That's 88 in the last full run, plus four fixed afterwards and re-run on their own: two that failed only intermittently under the full run's load, then passed 20 times in a row, and the two `restyle.spec.js:42` runs. All 32 failures are tests that open Search or Ask, or read the Listening section. Those are behind LaunchDarkly flags, which are evaluated on the server since #77. Without `LAUNCHDARKLY_SDK_KEY` in `.env.local`, every flag is off locally and those features don't render. Add the key and re-run to cover them.

The first run found three real problems, fixed in this PR:

- **#133:** a table corner written as `&nbsp` without its semicolon wasn't recognised as empty, so `/archive` still had an empty `<th>`. Any way of writing a non-breaking space now counts, in the page and in the publish warnings.
- **#132:** "Load more posts" focused the first link to the new post anywhere on the page. Older posts often link to newer ones, so focus could jump back up the page. Each post is now an `<article>`, and focus goes to the title of the first new article.
- **#121:** `restyle.spec.js` still looked for GitHub repo names in `<h2>`; #121 made them `<h3>`. The test is updated.

`card-links.spec.js` now leaves the dev overlay out of its axe check.

## 3. Manual checklist

Still to do by hand with VoiceOver. These items now have automated coverage, which tests the markup and behaviour but not how VoiceOver reads it:

| Checklist item | Covered by |
|---|---|
| "Skip to content" is the first Tab stop | `skip-link.spec.js` |
| GitHub "more" hides links from Tab, keeps focus, announces state | `show-more.spec.js` |
| Search and Ask are named modal dialogs, keep Tab inside, close on Esc and return focus, show a close button | `modal-dialog.spec.js` * |
| The search box can be left with Tab when empty | `search-a11y.spec.js` * |
| The search box is named, announces result counts, and arrows announce results | `search-a11y.spec.js` * |
| Focus rings in Search and Ask, and the selected result is clear | `search-ask-focus.spec.js` * |
| Focus on a post card shows "continue"; each card's link is its title | `card-links.spec.js` |
| More posts load from a keyboard button, and loading is announced | `load-more-posts.spec.js` |
| One `h1` per page, post title first | `heading-structure.spec.js` |
| Decorative icons and "• • •" dividers are hidden | `decorative-icons.spec.js` * and unit tests |
| The spinner is announced as "Loading" | unit tests |
| Ask announces "answering" once, then the answer once | unit tests |

\* These need the flag key to run locally (section 2).

## Found along the way

A post whose route file name has spaces (`2019 OCMTB Limestone Lap 1_May.gpx`) gets a 400 from `/api/maps/mapimageuri`, whose name check allows only `[\w.-]`. That map never draws, so this is a separate bug, not an accessibility one.
