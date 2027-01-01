# Pinned Post Section Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the front page's "Listening" column with a "Pinned Post" section that shows the pinned post's title image, headline, date and read time, whole intro and a "continue" footer, under a green section title.

**Architecture:** `PageSection` gains a generic `highlighted` prop that puts the pinned-band green behind its vertical title. A new `PinnedPostSection` builds on it. `FrontLandingLayout`'s `listening` slot becomes a `pinned` slot; `arrangeFrontPage` keeps the pin out of "Previously", which always holds up to five posts.

**Tech Stack:** Next.js 14 Pages Router, React 18, SCSS Modules, Jest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2027-01-01-pinned-post-section-design.md`

## Global Constraints

- Every new code file starts with two `// ABOUTME: ` lines; update ABOUTME lines and comments that the change makes false.
- 4-space indentation; match surrounding style; no linter exceptions.
- Unit tests find elements with `getByTestId` only — never by visible text.
- TDD: each behavior's test is written and seen failing before the code.
- Test output must be pristine (no unexpected console output or React warnings).
- E2E tests use the real site and database: no mocks. A test that needs a pinned post skips when the database has none (as `e2e/previous-posts-layout.spec.js` does today).
- Keep `components/spotify/RecentTracks.jsx`, its unit tests, and the `showRecentTracks` flag in `lib/flags/pageFlags.js`. Only the front page stops using them.
- Keep `components/PinnedPost.jsx`: the archive (`components/LogEntries.jsx`) still uses it.
- Section title copy is exactly `Pinned Post`.
- Green: `var(--theme-pinned-band-bg)` background, `var(--theme-panel-bg)` text, the same colour as the section behind it (`#1a1a1a`; `#000` in high contrast, where the band is white).

## Review Focus

- **Intro with links or a YouTube embed:** links in the intro must stay clickable — the headline link must not be stretched over the card (no `::after` overlay like `.titleLink` in `PreviousPosts.module.scss`). Test in Task 2.
- **Pinned post with no body:** no "continue" link (uses `hasBody`, which also honors `hasBody: true` on listed posts). Test in Task 2.
- **Pinned post with no title image:** card still renders headline, date, intro. Test in Task 2.
- **Pin among the six newest posts:** "Previously" still shows five. Test in Task 3.
- **No pin / pin is the hero:** the pinned wrapper is empty so CSS hides it and the row drops to two columns. Tests in Tasks 2 and 4.

---

### Task 1: `PageSection` `highlighted` prop

**Files:**
- Modify: `components/frontpage/PageSection.jsx`, `components/frontpage/PageSection.module.scss`
- Test: `__tests__/components/frontpage/PageSection.test.js`

**Interfaces:**
- Produces: `PageSection({ title, BgIcon, hero = false, highlighted = false, children, className, ...props })`. `highlighted` adds class `highlighted` to the `<section>` (`data-testid="page-section"`).

- [ ] **Step 1: Write the failing tests** in `PageSection.test.js`:
  - `it('should mark a highlighted section so its title sits on the green band')`: `renderScaffold({ highlighted: true })` → `getByTestId('page-section')` has class `highlighted`.
  - `it('should not highlight a section by default')`: `renderScaffold()` → `page-section` lacks class `highlighted`.
- [ ] **Step 2: Run** `npm test -- __tests__/components/frontpage/PageSection.test.js` — expect the first to FAIL.
- [ ] **Step 3: Implement.** Add `styles.highlighted` to the base classes when `highlighted`. In the SCSS, under `.pageSection`, add `&.highlighted`: `.sectionTitleContainer` gets `background-color: var(--theme-pinned-band-bg)` and equal left/right padding so the title sits centered in a full-height band (the container already stretches to the section's height in the flex row); `.sectionTitle` gets `color: var(--theme-panel-bg)`, the section's own background colour. The band's left corners should follow the panel's rounding (`border-radius: var(--theme-radius) 0 0 var(--theme-radius)` on the container). Comment the rule: the title column is a green band, like the archive's pinned label.
- [ ] **Step 4: Run** the same command — expect PASS.
- [ ] **Step 5: Commit** `git commit -m "PageSection: highlighted sections put their title on the green band"` (with the Co-Authored-By trailer).

### Task 2: `PinnedPostSection`

**Files:**
- Create: `components/frontpage/PinnedPostSection.jsx`, `components/frontpage/PinnedPostSection.module.scss`
- Test: `__tests__/components/frontpage/PinnedPostSection.test.js`

**Interfaces:**
- Consumes: `PageSection` with `highlighted` (Task 1); `PreviewTitleImage` (`components/frontpage/PreviewTitleImage`), `PostTitle` (`as="h3" link`), `PostedDate`, `EstimatedMinutesToRead`, `PostLink` (`components/PostLink`), `PostToHtml` (`model/PostToHtml`, `getIntro()`), `hasBody` (`lib/data/PostListings`).
- Produces: `export default function PinnedPostSection({ post = null })`. Returns `null` without a post.

Card order and test ids (inside the section content):
1. `PreviewTitleImage`
2. `PostTitle post as="h3" link` — plain link, not stretched
3. `data-testid="pinned-post-section-date"`: `<PostedDate/>` and `<EstimatedMinutesToRead/>`
4. `data-testid="pinned-post-section-intro"`: `dangerouslySetInnerHTML={{ __html: new PostToHtml(post).getIntro() }}`
5. footer `data-testid="pinned-post-section-footer"` containing, when `hasBody(post)`, a `PostLink` with `data-testid="pinned-post-section-continue"`: `continue <ChevronRight aria-hidden="true"/>`

`PageSection` props: `title="Pinned Post"`, `highlighted`, `BgIcon={Pin}` from `lucide-react`.

- [ ] **Step 1: Write the failing tests** (render the real `PageSection`; mock only `next/image`/image components if rendering them needs it, following `__tests__/components/PostHeader.test.js`):
  - `renders nothing without a post`: `render(<PinnedPostSection/>).container` is empty.
  - `renders a highlighted section titled "Pinned Post"`: `page-section` has class `highlighted`; `page-section-title` `textContent` is `'Pinned Post'`.
  - `shows the date and read time between the headline and the intro`: the h3 precedes `pinned-post-section-date`, which precedes `pinned-post-section-intro` (`compareDocumentPosition`).
  - `shows the whole intro as HTML`: post with `intro` of 60 words wrapped in `<p>` and containing `<a href="https://example.com/x" data-testid="intro-link">x</a>` → `pinned-post-section-intro` contains a `<p>`, its text has all 60 words, and `getByTestId('intro-link')` is inside it.
  - `links to the post from the footer when it has a body`: `pinned-post-section-footer` contains `pinned-post-section-continue`, whose `href` is the post's URL (as `PostLink` builds it).
  - `shows "continue" for a listed post whose body was left out`: `{ body: null, hasBody: true }` → continue present.
  - `has no continue link without a body`: `{ body: '' }` → `queryByTestId('pinned-post-section-continue')` is null, footer still present.
  - `renders without a title image`: post with no image or YouTube embed → date and intro present.
- [ ] **Step 2: Run** `npm test -- __tests__/components/frontpage/PinnedPostSection.test.js` — expect FAIL (module not found).
- [ ] **Step 3: Implement** the component and its stylesheet. Reuse `PreviousPosts.module.scss` card styles where they fit (title image, date, footer `.link` colour), but do not reuse `.post`'s hover highlight or `.titleLink`'s stretched overlay. The continue link is always visible (not opacity 0 until hover).
- [ ] **Step 4: Run** the same command — expect PASS, no console output.
- [ ] **Step 5: Commit** `git commit -m "Front page: PinnedPostSection shows the pinned post with its whole intro"`.

### Task 3: "Previously" without the pin

**Files:**
- Modify: `lib/data/FrontPagePosts.js`, `components/frontpage/PreviousPosts.jsx`
- Test: `__tests__/lib/data/FrontPagePosts.test.js`, `__tests__/components/frontpage/PreviousPosts.test.js`

**Interfaces:**
- Produces: `arrangeFrontPage(entries, pinnedPost) -> { latestPost, pinnedPost, recentPosts }` — same shape; `recentPosts` is always up to 5 posts, never the pin or the latest. `PreviousPosts({ initialPosts = null })` — no `pinnedPost` prop.

- [ ] **Step 1: Update the tests.** In `FrontPagePosts.test.js` use seven entries `[1..7]`:
  - nothing pinned → `recentPosts` `[2,3,4,5,6]`.
  - pin is newest → `pinnedPost: null`, `recentPosts` `[2,3,4,5,6]`.
  - pin `e(3)` → `pinnedPost: e(3)`, `recentPosts` `[2,4,5,6,7]`.
  - older pin `e(99)` → `recentPosts` `[2,3,4,5,6]` (no longer shortened to four).
  - no entries → unchanged.
  In `PreviousPosts.test.js` replace the `Pinned post` describe block with one test: `it('ignores a pinnedPost prop')` — rendering with `pinnedPost` shows only the recent posts' `post-header-*` ids, and `queryByTestId('post-header-9')` is null. Remove the `PinnedPost.module.scss` mock. Update both files' ABOUTME lines.
- [ ] **Step 2: Run** `npm test -- __tests__/lib/data/FrontPagePosts.test.js __tests__/components/frontpage/PreviousPosts.test.js` — expect FAIL.
- [ ] **Step 3: Implement.** `arrangeFrontPage`: slice to `PREVIOUSLY_LIMIT` regardless of the pin; update its ABOUTME and JSDoc. `PreviousPosts`: drop the prop, the `PinnedPost` import and its branch; spinner shows when `posts.length == 0`.
- [ ] **Step 4: Run** the same command — expect PASS.
- [ ] **Step 5: Commit** `git commit -m "Previously: leave the pinned post out and always show five posts"`.

### Task 4: Front page wiring and layout

**Files:**
- Modify: `pages/index.js`, `components/templates/FrontLandingLayout.jsx`, `components/templates/FrontLandingLayout.module.scss`
- Test: `__tests__/pages/index.test.js`, `__tests__/components/templates/FrontLandingLayout.test.js`
- E2E: delete `e2e/listening.spec.js`; create `e2e/pinned-post-section.spec.js`; modify `e2e/previous-posts-layout.spec.js`

**Interfaces:**
- Consumes: `PinnedPostSection({ post })` (Task 2), `arrangeFrontPage` (Task 3), `PreviousPosts({ initialPosts })` (Task 3).
- Produces: `FrontLandingLayout({ latest, github, pinned, previous })`; the `pinned` slot is wrapped in `<div className={styles.pinned}>`.

- [ ] **Step 1: Update the unit tests.**
  - `FrontLandingLayout.test.js`: rename the `listening` slot/test ids to `pinned`; order is github → pinned → previous; wrapper has class `pinned`; wrapper is empty when `pinned={null}`.
  - `index.test.js`: layout mock takes `pinned` instead of `listening`; mock `@/components/frontpage/PinnedPostSection` capturing props as `captured.pinnedPostSection`. Replace `hands the pinned post to PreviousPosts` with `hands the pinned post to PinnedPostSection` (`captured.pinnedPostSection.post` equals `post(9)`) and `does not give PreviousPosts the pinned post` (`captured.previousPosts.pinnedPost` undefined). Replace the recent-tracks test with `no longer shows recent tracks on the front page` (`queryByTestId('recent-tracks')` null, `captured.enabledFeatures ?? []` lacks `showRecentTracks`). `getEntries` called with `(0, 7)`; split test uses seven posts → recent `[2..6]`; pinned test uses seven posts and pin `99` → recent `[2,3,4,5,6]`. Update the `FRONT_PAGE_POSTS` comment's expectations.
- [ ] **Step 2: Run** `npm test -- __tests__/pages/index.test.js __tests__/components/templates/FrontLandingLayout.test.js` — expect FAIL.
- [ ] **Step 3: Implement.**
  - `pages/index.js`: `FRONT_PAGE_POSTS = 7` with its comment saying it is the latest post plus five for "Previously", plus one in case the pin is among them; `pinned={<PinnedPostSection post={pinnedPost}/>}`; `PreviousPosts` without `pinnedPost`; remove the `RecentTracks` and `FeatureEnabled` imports.
  - `FrontLandingLayout`: `listening` → `pinned` in the prop, wrapper and SCSS. Mobile (column-reverse): give `.pinned` `order: 1` so it stacks first, right under the hero; update the comment to read "previous, github, then pinned at the top". Desktop: `order: 0`, middle column, same stretch and `:empty` rules as today.
- [ ] **Step 4: Run** `npm test` (whole suite) — expect PASS, pristine output.
- [ ] **Step 5: E2E.**
  - Delete `e2e/listening.spec.js` (nothing renders Listening any more; `RecentTracks` keeps its unit tests).
  - `e2e/previous-posts-layout.spec.js`: remove the `a pinned post is no taller than its card` test and its ABOUTME half; add `no card under "Previously" is pinned` — `list.getByTestId('pinned-post')` has count 0.
  - `e2e/pinned-post-section.spec.js` (skip each test when the served page has no `pinnedPost` in `__NEXT_DATA__`, reading it as `prerendered-listings.spec.js` does):
    - `the Pinned Post section shows the whole intro and links to the post` — section with heading `Pinned Post` (level 2) visible; the trimmed `textContent` of its `pinned-post-section-intro` equals the trimmed `textContent` of `pageProps.pinnedPost.intro` parsed in the page (`new DOMParser().parseFromString(intro, 'text/html').body.textContent`); when the post has a body, `pinned-post-section-continue`'s `href` contains `pageProps.pinnedPost.entryId`.
    - `the section title sits on the green band` — computed `background-color` of `page-section-title-container` is `rgb(51, 255, 51)` (`#33ff33`) and the title's `color` equals the section's computed `background-color` (`rgb(26, 26, 26)`).
    - `the section is placed for the viewport` — desktop: github.x < pinned.x < previous.x and heights within 1px; mobile: pinned.y < previous.y < github.y.
    - `the front page has no Listening section` (no skip) — heading `Listening` count 0.
- [ ] **Step 6: Run** `npm run test:e2e -- e2e/pinned-post-section.spec.js e2e/previous-posts-layout.spec.js` against the local dev DB — expect PASS (pin-dependent tests may report skipped if no post is pinned; say so). Run `npm run lint` — clean.
- [ ] **Step 7: Commit** `git commit -m "Front page: Pinned Post takes Listening's place"`.
