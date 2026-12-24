# Resized Images on Bunny Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve ready-made resized photos from Bunny, so the site never uses Vercel's image optimizer.

**Architecture:** One module names the copies; the publisher and a backfill command create them with `sharp`; `OptimizedImage` points `next/image` at them through a custom loader and falls back to the original.

**Tech Stack:** Next.js 16.4 (Pages Router), React 18, Jest 29, Playwright, sharp ^0.35.5, Bunny Storage HTTP API.

**Spec:** `docs/superpowers/specs/2026-12-23-bunny-resized-images-design.md`

## Global Constraints

- Widths `384, 640, 1200, 1920`; WebP quality `75`; path `resized/<width>/<original file name>.webp`.
- Resizable: `.jpg .jpeg .png .webp`, any letter case, zone root only.
- Never write to or delete an original except where the publisher already does. No database changes.
- No task may run `op`, contact the Bunny storage API, or push. Tests use fakes.
- Every new code file starts with two `// ABOUTME: ` comment lines. Four-space indents, except `next.config.js` (two).
- Component tests find elements by `getByTestId`. Test output stays clean. Smallest reasonable change; no unrelated edits.
- Commit messages end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Review Focus

- File names with spaces, commas or `%` (`2_photo 1.JPG`): the URL in `srcset` must be valid and match the stored copy. (Tasks 1, 4)
- Photo from a phone with EXIF rotation: the copy must be upright. (Task 1)
- Replacing a photo when a copy upload fails: re-running must redo both. (Task 2)
- One corrupt photo in the backfill: the rest must still be done. (Task 3)
- First backfill run, when `resized/` doesn't exist yet: treated as empty. (Task 1)

---

### Task 1: Name, make and store copies

**Files:**
- Create: `lib/images/ResizedCopies.js`, `lib/publish/resizeImage.js`, `lib/publish/ResizedCopyStore.js`
- Modify: `siteconfig.json`, `lib/publish/CdnStore.js`, `package.json` + lockfile (`npm install --save-dev sharp@^0.35.5`)
- Test: `__tests__/lib/images/ResizedCopies.test.js`, `__tests__/lib/publish/resizeImage.test.js`, `__tests__/lib/publish/ResizedCopyStore.test.js`, `__tests__/lib/publish/CdnStore.test.js`

**Interfaces — Produces:**
- `siteconfig.json`: `images.resizedWidths: [384, 640, 1200, 1920]`
- `ResizedCopies.js`: `RESIZED_WIDTHS: number[]` (from siteconfig, loaded with `require('../../siteconfig.json')` as `OptimizedImageHost.js` does); `isResizable(name: string): boolean`; `resizedFolder(width): string` → `'resized/640'`; `resizedPath(name, width): string` → `'resized/640/img_1094.jpg.webp'`
- `resizeImage(bytes: Buffer, width: number): Promise<Buffer>` (default export)
- `ResizedCopyStore` (default export): `constructor({ cdn, resize = resizeImage })`; `upload(name, bytes): Promise<void>`; `delete(name): Promise<void>`. Both do nothing when `!isResizable(name)`.
- `CdnStore`: `list(folder = '')`, `download(name): Promise<Buffer>`; `upload`, `delete` and `download` accept paths such as `resized/640/a.webp`

- [ ] **Step 1: Write failing tests**
  - `isResizable`: true for `a.jpg`, `a.JPG`, `a.jpeg`, `a.png`, `a.webp`, `2_photo 1.JPG`; false for `a.gif`, `a.svg`, `a.heic`, `a.gpx`, `a.pdf`, `maps/a.jpg`, `unknown`.
  - `resizedPath('2_photo 1.JPG', 640)` is `'resized/640/2_photo 1.JPG.webp'`.
  - `resizeImage`, with real sharp and images created in the test: a 2000×1000 JPEG at 640 gives WebP 640×320; a 300×200 at 640 stays 300×200; a 200×100 JPEG with EXIF orientation 6 at 640 gives 100×200.
  - `ResizedCopyStore.upload('a.jpg', bytes)` uploads four files, paths in width order, type `image/webp`; if the resize rejects it uploads nothing and throws a `PublishError` whose message contains `a.jpg`; `a.pdf` uploads nothing. `delete('a.jpg')` deletes the four paths; `a.pdf` deletes nothing.
  - `CdnStore`: `upload('resized/640/my photo.jpg.webp', …)` PUTs to `…/raserio/resized/640/my%20photo.jpg.webp`; `list('resized/640')` GETs `…/raserio/resized/640/`; a 404 for a folder gives an empty Map, while a 404 for the root still throws; `download('my photo.jpg')` GETs with the access key and returns the bytes; a failed download is a `PublishError` naming the file and status.
- [ ] **Step 2: Run them; expect failures for the missing modules and methods** — `npx jest --coverage=false ResizedCop resizeImage CdnStore`
- [ ] **Step 3: Implement.** `resizeImage` is `sharp(bytes).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 75 })`. `ResizedCopyStore.upload` makes all four copies before uploading any. `CdnStore` encodes each path segment separately; update its ABOUTME, which says "root". Do not add listing or resizing to anything else.
- [ ] **Step 4: Run them again; expect PASS**
- [ ] **Step 5: Commit** — `Publisher: make and store resized copies of photos`

### Task 2: Publish and delete copies with their originals

**Files:**
- Modify: `lib/publish/Publisher.js`, `lib/publish/Deleter.js`, `scripts/blog-post.js`, `README.md`
- Test: `__tests__/lib/publish/Publisher.test.js`, `__tests__/lib/publish/Deleter.test.js`

**Interfaces:**
- Consumes: `ResizedCopyStore` from Task 1.
- Produces: `Publisher` and `Deleter` constructors take a required `resizedCopies` (a `ResizedCopyStore`); `withServices` in `scripts/blog-post.js` supplies `resizedCopies`, built from the same `cdn`.

- [ ] **Step 1: Write failing tests** (fake `resizedCopies` recording calls, in the style of `fakeCdn`)
  - Publishing `images/hero.jpg` calls `resizedCopies.upload('hero.jpg', <its bytes>)` before `cdn.upload('hero.jpg', …)`: assert the order from one shared event list.
  - If `resizedCopies.upload` rejects, publish rejects, `cdn.uploads` is empty and `writer.records` is empty.
  - An unchanged (skipped) file and a dry run make no copies.
  - Deleting with `purgeFiles` calls `resizedCopies.delete` for each purged name and not for shared names; without `purgeFiles`, never.
  - A copy that can't be deleted is listed in the existing "could not be deleted" `PublishError`, and the remaining files are still deleted.
- [ ] **Step 2: Run; expect FAIL** — `npx jest --coverage=false lib/publish/Publisher lib/publish/Deleter`
- [ ] **Step 3: Implement.** In the upload loop, read the bytes once, upload copies, then the original, with a comment saying why in that order (see the spec's "Publishing"). In `Deleter`, delete the original and its copies inside the existing try block. README: under "Publishing a post", say photos also get resized copies in `resized/`; under "Deleting a post", say `--purge-files` deletes those too.
- [ ] **Step 4: Run; expect PASS. Then `npm run build:publish`; expect success**
- [ ] **Step 5: Commit** — `Publisher: resize photos when publishing, and purge the copies`

### Task 3: Command to make missing copies

**Files:**
- Create: `lib/publish/ResizedBackfill.js`
- Modify: `lib/publish/cli.js`, `scripts/blog-post.js`, `README.md`
- Test: `__tests__/lib/publish/ResizedBackfill.test.js`, `__tests__/lib/publish/cli.test.js`

**Interfaces:**
- Consumes: `CdnStore.list(folder)`, `CdnStore.download(name)`, `ResizedCopyStore.upload(name, bytes)`, `RESIZED_WIDTHS`, `isResizable`, `resizedFolder`.
- Produces: `ResizedBackfill` (default export): `constructor({ cdn, resizedCopies, log })`; `run({ dryRun = false } = {}): Promise<{ missing: number, made: number, failures: string[] }>`. `parseArgs(['--resize-images', '--dry-run'])` → `{ command: 'resize-images', dryRun: true }`.

- [ ] **Step 1: Write failing tests**
  - Only resizable root files missing at least one width are downloaded and uploaded; one with all four is skipped; `a.gpx` and `a.gif` are ignored.
  - Dry run downloads and uploads nothing, and returns `missing` with `made: 0`.
  - With three photos where one's upload rejects, the other two are made, and `failures` has one line containing the failed name and the error message.
  - No more than 4 photos are in progress at once.
  - A progress line is logged every 100 photos (`100 of 250`).
  - `parseArgs`: `--resize-images` alone gives `dryRun: false`; combined with a folder, `--gen`, `--delete`, `--pull`, `--reindex`, `--force`, `--yes` or `--purge-files` it is a usage error. `USAGE` mentions `--resize-images`.
- [ ] **Step 2: Run; expect FAIL** — `npx jest --coverage=false ResizedBackfill lib/publish/cli`
- [ ] **Step 3: Implement.** The script prints `Made copies of <made> photos.` (dry run: `<missing> photos need copies; nothing changed.`), then any failures through `printList` under `Could not make copies of these (run the command again to retry):`, and exits 1 if there were failures. README: a short "Resized photos" section covering the command and the `resized/<width>/<name>.webp` layout.
- [ ] **Step 4: Run; expect PASS. Then `npm run build:publish`; expect success**
- [ ] **Step 5: Commit** — `Publisher: add --resize-images to make missing resized copies`

### Task 4: Serve the copies

**Files:**
- Modify: `lib/images/ResizedCopies.js`, `components/OptimizedImage.jsx`, `next.config.js`, `docs/performance-work-2026-11.md`, `e2e/post-page-loading.spec.js`, `e2e/post-images.spec.js`
- Delete: `lib/images/OptimizedImageHost.js` and its test (cases move to `ResizedCopies.test.js`)
- Test: `__tests__/lib/images/ResizedCopies.test.js`, `__tests__/components/OptimizedImage.test.js`, `__tests__/build/ImageSizes.test.js`, and any component test that expects `/_next/image`

**Interfaces:**
- Consumes: `isResizable`, `resizedPath`, `RESIZED_WIDTHS`, `siteconfig.json` `images.postcard`.
- Produces: `hasResizedCopies(src): boolean`; `resizedCopyUrl({ src, width }): string` (a `next/image` loader).

- [ ] **Step 1: Write failing tests**
  - `hasResizedCopies`: true for `https://raserio.b-cdn.net/photo.jpg` and `https://raserio.b-cdn.net/2_photo 1.JPG`; false for `https://raserio.b-cdn.net/maps/ride.jpg`, `…/anim.gif`, `http://` URLs, YouTube, Google Maps, `/img/gold-rush-desktop.jpg`, `https://raserio.b-cdn.net/100%.jpg` (malformed escape), `undefined` and `null`.
  - `resizedCopyUrl({ src: 'https://raserio.b-cdn.net/2_photo 1.JPG', width: 640 })` is `https://raserio.b-cdn.net/resized/640/2_photo%201.JPG.webp`; the same for a `src` already containing `%20`; a comma becomes `%2C`.
  - `OptimizedImage` with a CDN photo has a `srcset` containing `https://raserio.b-cdn.net/resized/640/photo.jpg.webp 640w` and no `/_next/image` anywhere; on error it loads the original; the existing fallback, `onError` and changed-`src` tests keep passing with updated URLs.
  - `ImageSizes.test.js`: every width in `next.config.js` `imageSizes` and `deviceSizes`, taken together, equals `images.resizedWidths` in `siteconfig.json`, since any other width has no copy.
- [ ] **Step 2: Run; expect FAIL** — `npx jest --coverage=false ResizedCopies OptimizedImage ImageSizes`
- [ ] **Step 3: Implement.** Pass `loader={resizedCopyUrl}` to `Image` only when a copy is being used. In `next.config.js` derive `imageSizes` (first width) and `deviceSizes` (the rest) from `siteConfig.images.resizedWidths`, and remove `remotePatterns`, `formats`, `qualities`, `minimumCacheTTL`, `titleImageHost` and their comments. Update comments that mention Vercel's or Next's optimizer. Point the e2e URL pattern at `https://raserio.b-cdn.net/resized/`, and in `post-images.spec.js` also assert that no image on the page requests `/_next/image`. Add a dated line to the performance doc's next/image item saying copies now come from Bunny. Leave `PostTitleImage`'s behaviour alone.
- [ ] **Step 4: Run the whole suite, lint and build** — `npx jest --coverage=false`, `npm run lint`, `npm run build`; expect all green
- [ ] **Step 5: Commit** — `Images: serve resized copies from Bunny instead of Vercel`
