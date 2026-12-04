# Pinned Post Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let one post be pinned to the top of "Previously" on the front page and the top of `/archive`, marked with a green left border and a vertical "Pinned post" label.

**Architecture:** A `pinned` boolean column on `blog_entries`. *The* pinned post is the newest flagged post. `PostRepository` reads it and can leave it out of date-ordered pages. The front page arranges its posts with a pure function. The archive renders the pinned post above `LogEntries`, whose pages ask the API to skip it. The publisher carries `pinned` from `post.json` to the column.

**Tech Stack:** Next.js 13 pages router (ISR), React, SCSS modules, CockroachDB via `pg`, Jest + React Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-04-pinned-post-design.md`

> **Note (after final review):** `skipPinned` was replaced by an explicit `excludeEntryId` (the client names the post to leave out), so CDN-cached scroll pages always agree with the ISR page about which post is pinned. Tasks 3 and 5 below describe the original `skipPinned` design.

## Global Constraints

- Column: `pinned BOOL NOT NULL DEFAULT false` on `blog_entries`; no uniqueness constraint.
- The pinned post is the newest row with `pinned = true` in the site's order, `date_posted DESC, entry_id ASC` (`POST_ORDER` in `PostRepository`). Other flagged posts are ordinary posts.
- The hero always shows the newest post, pinned or not.
- "Previously" always holds at most 5 posts. The pinned post comes first unless it is the hero. It never appears twice on the page.
- Tag pages, RSS, `/archive/[postId]` prerendering, next/prev and search stubs are unchanged.
- Label text: `Pinned post`, rendered as real text (not CSS `content`), shown uppercase and vertical like `PageSection` titles. Border colour: `var(--theme-info-color)`.
- `post.json` `"pinned"`: optional, boolean or absent/null; absent or null is written as `false`.
- The migration must run on production before this deploys, because the new queries select `pinned`.
- New files start with two `// ABOUTME:` lines, like the rest of the repo.

## Review Focus

- **No flagged posts at all:** the front page and archive look exactly as they do today, with no empty pinned slot. Tested in Tasks 4 and 5.
- **The pinned post is the newest:** it shows in the hero only, and "Previously" holds the next 5 posts. Tested in Task 4.
- **The pinned post is among the next 5:** it moves to the top of "Previously", isn't repeated, and the section still holds 5 posts. Tested in Task 4.
- **Archive pages loaded while scrolling:** they never contain the pinned post. `CachingPostDao` mustn't record a pinned-skipping page as next/prev neighbours, because that would make the post page's prev/next links skip over the pinned post. Tested in Task 3.
- **An existing `post.json` with no `pinned` key:** it still validates and republishes as unpinned. Tested in Task 2.

---

### Task 1: Schema migration script

**Files:**
- Create: `scripts/pinned/add-pinned-column.sql`

- [ ] **Step 1: Write the script.** It has ABOUTME lines in `--` comments, like `scripts/ask/create-ask-tables.sql` ("Run by hand in the CockroachDB Cloud SQL shell"), and one statement:
  `ALTER TABLE blog_entries ADD COLUMN IF NOT EXISTS pinned BOOL NOT NULL DEFAULT false;`
  Add a comment noting that `blog_publisher`'s existing table-level UPDATE grant covers the column.
- [ ] **Step 2: Apply it to the local dev database.**
  Run: `npm run devdb:start && docker compose exec -T db cockroach sql --insecure < scripts/pinned/add-pinned-column.sql`
  Then: `docker compose exec db cockroach sql --insecure -e "SHOW COLUMNS FROM blog_entries" | grep pinned`
  Expected: a `pinned | BOOL | false | false` row. If `.env.local` doesn't point at the local database, stop and report: production gets the script from Chris, not from this plan.
- [ ] **Step 3: Commit** `scripts/pinned/add-pinned-column.sql` with the message "Add the blog_entries.pinned column".

### Task 2: Publisher writes `pinned`

**Files:**
- Modify: `lib/publish/validate.js` (`checkPost`), `lib/publish/postRecord.js` (`buildPostRecord`), `lib/publish/PostWriter.js` (`#writeEntry`), `lib/publish/PostScaffold.js` (scaffolded `post.json`)
- Test: `__tests__/lib/publish/validate.test.js`, `postRecord.test.js`, `PostWriter.test.js`, `PostScaffold.test.js`

**Interfaces:**
- Produces: the post record gains `pinned: boolean`.

- [ ] **Step 1: Write the failing tests**, following each file's existing style:
  - validate: `"pinned": true` and `"pinned": false` give no errors, and so does a `post.json` with no `pinned` key. `"pinned": "yes"` gives exactly `'post.json: "pinned" must be true, false or absent.'`
  - postRecord: `pinned: true` → `record.pinned === true`; absent → `false`; `null` → `false`.
  - PostWriter: for both a new entry (INSERT) and an existing one (UPDATE), the `blog_entries` statement's parameters include the record's `pinned` value. No statement touches any other entry's `pinned`; assert that no query other than the INSERT/UPDATE mentions `pinned`.
  - PostScaffold: the scaffolded `post.json` has `"pinned": false`.
- [ ] **Step 2: Run them to see them fail.** Run: `npx jest __tests__/lib/publish` and expect the new tests to fail.
- [ ] **Step 3: Implement.** In `checkPost`, reject any non-null value that isn't a boolean. In `buildPostRecord`, set `pinned: post.pinned === true`. In `#writeEntry`, add `pinned` to the INSERT column list and to the UPDATE `SET` as a bound parameter. In `PostScaffold`, add `pinned: false` after `tags`.
- [ ] **Step 4: Run the tests and confirm they pass.** Run: `npx jest __tests__/lib/publish`. Expected: all pass.
- [ ] **Step 5: Commit** with the message "Publish the pinned flag from post.json".

### Task 3: Reading the pinned post, and pages that skip it

**Files:**
- Modify: `lib/data/PostRepository.js`, `app/api/entries/latest/[page]/route.js`, `model/PostDao.js`, `model/CachingPostDao.js`, `siteconfig.json` (`api.endpoints.entries.latest`)
- Test: `__tests__/lib/data/PostRepositoryPinned.test.js` (new; a unit test with a fake `Database` passed to the `PostRepository` constructor, because the existing `PostRepository.test.js` runs against a real database and must not write), `__tests__/app/api/entries/routes.test.js`, the existing `CachingPostDao`/`PostDao` tests (find them with `ls __tests__/model`)

**Interfaces:**
- Produces:
  - `PostRepository#getPinnedPost(): Promise<Post|null>`: the newest post with `pinned = true` in `POST_ORDER`, with its attachments and tags, or null.
  - `PostRepository#getEntries(page = 0, pageSize = 10, { skipPinned = false } = {})`: when `skipPinned`, leaves *the* pinned post out (only that one; older flagged posts stay).
  - API: `GET /api/entries/latest/[page]?pageSize=N&skipPinned=true`; any other `skipPinned` value means false.
  - Client `PostDao#getEntries(page, pageSize, { skipPinned = false } = {})` and `CachingPostDao#getEntries(page, pageSize, options)`.
  - Posts do **not** gain a `pinned` field: callers learn the pinned post only from `getPinnedPost()`.

- [ ] **Step 1: Write the failing tests.**
  - Repository (fake database that records `sql`/`params` and returns canned rows; the attachments and tags queries return `[]`):
    - `getPinnedPost` issues a query containing `WHERE pinned` and `ORDER BY date_posted DESC, entry_id ASC` and `LIMIT 1`, and returns the mapped post; with no rows it returns `null` and skips the attachments and tags queries.
    - `getEntries(0, 5, { skipPinned: true })` SQL contains `IS DISTINCT FROM` with a subquery selecting the newest pinned `entry_id`; `getEntries(0, 5)` SQL doesn't mention `pinned`.
  - Route: `?skipPinned=true` calls `getEntries(page, pageSize, { skipPinned: true })`; no parameter calls it with `{ skipPinned: false }`. Mock `PostRepository.getInstance` in a new `describe` block if the existing ones hit the real database.
  - PostDao: `getEntries(1, 30, { skipPinned: true })` fetches a URL ending `/entries/latest/1?pageSize=30&skipPinned=true`, and without the option the URL has no `skipPinned`.
  - CachingPostDao: with `{ skipPinned: true }` it caches each post but sets **no** next/prev meta; without the option, behaviour is unchanged.
- [ ] **Step 2: Run them to see them fail.** Run: `npx jest __tests__/lib/data/PostRepositoryPinned.test.js __tests__/app/api/entries __tests__/model`
- [ ] **Step 3: Implement.**
  - Add `PINNED_ENTRY_ID_SQL = \`SELECT entry_id FROM blog_entries WHERE pinned ORDER BY ${POST_ORDER} LIMIT 1\`` next to `POST_ORDER`. `skipPinned` passes `entry_id IS DISTINCT FROM (${PINNED_ENTRY_ID_SQL})` as `#selectPosts`'s `where`. `getPinnedPost` uses `#selectPosts('pinned', [], POST_ORDER, 'LIMIT 1')`.
  - Endpoint template: `/entries/latest/{page}?pageSize={pageSize}{skipPinned}`. `PostDao` passes `skipPinned: '&skipPinned=true'` or `''`. Check that `getLatestPost` and the other `entries.latest` callers still fill the placeholder with `''`.
  - `CachingPostDao#getEntries(page, pageSize, options = {})` forwards the options and only records neighbours when `!options.skipPinned`.
- [ ] **Step 4: Run the tests and confirm they pass**, using the Step 2 command plus `npx jest __tests__/lib/data/PostRepository.test.js` against the local devdb to check that nothing has regressed. Expected: all pass.
- [ ] **Step 5: Commit** with the message "Read the pinned post and page around it".

### Task 4: `PinnedPost` wrapper and the front page

**Files:**
- Create: `components/PinnedPost.jsx`, `components/PinnedPost.module.scss`, `lib/data/FrontPagePosts.js`
- Modify: `pages/index.js`, `components/frontpage/PreviousPosts.jsx`
- Test: `__tests__/components/PinnedPost.test.js`, `__tests__/lib/data/FrontPagePosts.test.js`, `__tests__/components/frontpage/PreviousPosts.test.js`

**Interfaces:**
- Consumes: `PostRepository#getPinnedPost()`, `getEntries(0, 6)` (Task 3).
- Produces:
  - `<PinnedPost>{children}</PinnedPost>`: a wrapper `div` with `data-testid="pinned-post"`, holding a `<p>` with the text `Pinned post` (the vertical label) followed by the children.
  - `arrangeFrontPage(entries: Post[], pinnedPost: Post|null): { latestPost: Post|null, pinnedPost: Post|null, recentPosts: Post[] }`. It's pure, and `recentPosts` never includes the pinned post.
  - `PreviousPosts({ initialPosts, pinnedPost = null })`.

- [ ] **Step 1: Write the failing tests.** Here `e(n)` is a post with `entryId: n`, and `entries = [e(1)…e(6)]`, newest first:
  - `arrangeFrontPage(entries, null)` → `{ latestPost: e(1), pinnedPost: null, recentPosts: [e(2)…e(6)] }`.
  - Pinned is the newest: `arrangeFrontPage(entries, e(1))` → `pinnedPost: null`, `recentPosts: [e(2)…e(6)]`.
  - Pinned is within the next 5: `arrangeFrontPage(entries, e(3))` → `pinnedPost: e(3)`, `recentPosts: [e(2), e(4), e(5), e(6)]`.
  - Pinned is older: `arrangeFrontPage(entries, e(99))` → `pinnedPost: e(99)`, `recentPosts: [e(2)…e(5)]`.
  - Empty: `arrangeFrontPage([], e(99))` → `latestPost: null`, `pinnedPost: e(99)`, `recentPosts: []`.
  - PinnedPost renders its children and the text "Pinned post".
  - PreviousPosts with `pinnedPost` renders exactly one `pinned-post` wrapper containing that post's title, placed before the other post titles. Without `pinnedPost` it renders no wrapper.
- [ ] **Step 2: Run them to see them fail.** Run: `npx jest __tests__/lib/data/FrontPagePosts.test.js __tests__/components/PinnedPost.test.js __tests__/components/frontpage/PreviousPosts.test.js`
- [ ] **Step 3: Implement.**
  - `arrangeFrontPage`: the latest post is `entries[0]`. The pin is dropped when it is the latest. The rest are `entries.slice(1)` without the pin, cut to `5 - (pin ? 1 : 0)`.
  - `pages/index.js`: fetch `getEntries(0, 6)` and `getPinnedPost()` with `Promise.all`, and pass the arranged props on. `PreviousPosts` gets `pinnedPost`.
  - `PreviousPosts` renders `<PinnedPost><PostHeader post={pinnedPost}/></PinnedPost>` first inside `.prevPosts`. Leave its client-side fallback fetch alone.
  - Styles (`PinnedPost.module.scss`): a `display: flex` row. A left border in `var(--theme-info-color)` (about 4px). A label column copying the `PageSection` title technique (`@include` the same small-screen sizing, monospace, uppercase, `letter-spacing: 0.05em`, rotated -90deg from the top left, `white-space: nowrap`) in `var(--theme-info-color)` at a smaller size than the section titles. The content column uses `flex: 1; min-width: 0`.
- [ ] **Step 4: Run the tests and confirm they pass.** Run the Step 2 command plus `npx jest __tests__/components/frontpage`. Expected: all pass.
- [ ] **Step 5: Commit** with the message "Show the pinned post atop Previously".

### Task 5: Archive

**Files:**
- Modify: `pages/archive/index.jsx`, `components/LogEntries.jsx`
- Test: `__tests__/pages/archive/index.test.js`, `__tests__/components/LogEntries.test.js`

**Interfaces:**
- Consumes: `getPinnedPost()`, `getEntries(page, size, { skipPinned })` (Task 3), `PinnedPost` (Task 4), `toListedPost` (`lib/data/PostListings.js`).
- Produces: `LogEntries({ ..., pinnedPost = null })`. When it's given, `LogEntries` renders it first, wrapped in `PinnedPost`, and loads every page with `{ skipPinned: true }`.

- [ ] **Step 1: Write the failing tests.**
  - Archive `getStaticProps`: with a pinned post, `props.pinnedPost` is that post passed through `toListedPost` (`body: null`), and `getEntries` was called with `(0, pageSize, { skipPinned: true })`. With none, `props.pinnedPost` is `null`.
  - LogEntries with `pinnedPost`: one `pinned-post` wrapper holding that post, before every other entry. Loading the next page calls `postDao.getEntries(1, pageSize, { skipPinned: true })`. Without `pinnedPost` there's no wrapper and the call is `getEntries(1, pageSize, { skipPinned: false })`. The tag path is unchanged.
- [ ] **Step 2: Run them to see them fail.** Run: `npx jest __tests__/pages/archive/index.test.js __tests__/components/LogEntries.test.js`
- [ ] **Step 3: Implement.** In the archive's `getPageStaticProps`, fetch both with `Promise.all`. In `LogEntries`, `skipPinned = Boolean(pinnedPost)`, and render `<PinnedPost><ReadPostView post={pinnedPost} showNextPrev={false}/></PinnedPost>` before the entries.
- [ ] **Step 4: Run the full suite and confirm it passes.** Run: `npx jest`. Expected: all pass.
- [ ] **Step 5: Commit** with the message "Show the pinned post atop the archive".

### Task 6: Verify in the browser against the local devdb

- [ ] **Step 1: Pin a post that isn't among the newest 6** (local devdb only): `UPDATE blog_entries SET pinned = true WHERE entry_id = <an older id>`. Start the dev server with the `run` skill or `npm run dev`.
- [ ] **Step 2: Front page.** The hero shows the newest post. "Previously" has 5 cards, the first being the pinned post with the green border and vertical "Pinned post" label. Check light and dark themes and a 375px-wide viewport.
- [ ] **Step 3: Archive.** The pinned post is first. Scroll through at least two loaded pages and confirm it doesn't appear again. Its own post page still shows correct prev/next.
- [ ] **Step 4: The edge cases.** Pin the newest post: it's only in the hero, and "Previously" shows 5 unpinned posts. Pin the 3rd newest: it's at the top of "Previously" and not repeated. Flag a second, older post: only the newest flagged one is styled as pinned.
- [ ] **Step 5: Reset the local data** (`UPDATE blog_entries SET pinned = false`). Run `npm run lint` and `npx jest` again, and record the results in the PR description, including the reminder to run `scripts/pinned/add-pinned-column.sql` on production before merging.
