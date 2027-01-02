# raser.io: Chris Raser's Personal Blog

## Prerequisites
 - homebrew (`brew` utility)
   - Just used for startup process. If you prefer to install nvm/vercel/etc some other way, go for it.
 - node
 - nvm
 

## Getting Started

### My typical flow for setting up an entirely new machine

  - install brew
  - `brew install nvm`
  - `nvm install node`

### Setting up raser.io for local development

  - `npm install`
  - `brew install vercel-cli`
  - `vercel login`
  - `vercel link`
  - `vercel env pull`
  - `npm run dev-prod` (starts local dev pointing to prod back-end API)


## The local database

Development runs against a CockroachDB node in Docker, matching the version production runs
(`docker-compose.yml`). `DATABASE_URL` in `.env.local` points at it, and `PROD_DATABASE_URL` holds
production, which only `npm run devdb:pull` reads. Docker Desktop must be running.

```bash
# Start the database. Serves SQL on 26257, with a console on http://localhost:8080
npm run devdb:start

# Replace everything in the local database with a copy of production
npm run devdb:pull

# Stop the database. The data stays in the container's volume
npm run devdb:stop
```

`npm run devdb:pull` refuses to run unless `DATABASE_URL` points at this machine, because it drops
every table in the target before it writes. It only reads production.

Every checkout and worktree shares the one container and volume: `docker-compose.yml` fixes the
Compose project name as `raserio`.

Note that `vercel env pull` rewrites `.env.local` and will put the production `DATABASE_URL`
back. Restore the two database variables afterwards.


## Testing

This project enforces comprehensive test coverage to maintain code quality.

### Coverage Policy

- **Target**: 70% statement coverage across all source files
- **Enforcement**: Automated on all Pull Requests to `main` branch
- **Policy Rules**:
  - If main branch coverage < 70%: PRs must **improve** overall coverage
  - If main branch coverage ≥ 70%: PRs must **maintain** coverage ≥ 70%
  - PRs that fail coverage requirements cannot be merged

### Running Tests Locally

```bash
# Run all tests
npm test

# Run tests with coverage report
npm run test:coverage

# Run tests with coverage and open HTML report
npm run test:coverage:open
```

### Understanding Coverage Reports

Coverage is measured using Jest's statement coverage across these directories:
- `components/` - React components
- `lib/` - Utility libraries
- `model/` - Data models and DAOs
- `app/` - Next.js app directory
- `pages/` - Next.js pages

**Excluded from coverage**:
- Test files (`*.test.js`, `*.spec.js`)
- Configuration files
- Build artifacts and dependencies
- Mock files and setup files

### Improving Coverage

If your PR fails the coverage check:

1. **Add tests for new code**: Every new component/function should have corresponding tests
2. **Test edge cases**: Cover error conditions and boundary cases
3. **Remove dead code**: Unused code hurts coverage percentage
4. **Use coverage reports**: Run `npm run test:coverage:open` to see exactly which lines need testing

### Coverage Failure Scenarios

**"This change must improve test coverage"**
- Your PR doesn't increase overall coverage when it's currently below 70%
- Add tests for your changes or remove unused code

**"This change would lower the overall test coverage below 70%"**
- Your PR would drop coverage below the minimum threshold
- Add tests to maintain the 70% minimum

### Emergency Procedures

For critical hotfixes that need to bypass coverage requirements, repository administrators can:
1. Temporarily disable branch protection rules
2. Merge the hotfix
3. Re-enable branch protection
4. Follow up with a coverage improvement PR

## Current State of Things

- Currently in its infancy, still building out some features that were supported by old Java-based site.

## Goals

- replace outdated, expensive-to-host Java/JSP implementation
- personal playground for new ideas/frameworks


## Overview

- Front end (this codebase) on Vercel
- Back end is Spring Boot hosted on Heroku


## Publishing a post

Posts are written as folders under `posts/` (gitignored) and published to production with
`npm run blog-post`, which first bundles the tool into `bin/blog-post.mjs` (`npm run build:publish`).

```bash
# Create posts/my-trip/ with post.json, intro.html, body.html, images/ and docs/
npm run blog-post -- --gen my-trip

# Show what publishing would do, without changing anything
npm run blog-post -- posts/my-trip --dry-run

# Publish (asks for confirmation; --yes skips the question)
npm run blog-post -- posts/my-trip
```

`npm run post:gen -- my-trip` and `npm run post:pub -- posts/my-trip` are shorthands for the
`--gen` and publish commands above. They run `bin/blog-post.mjs` as it is, without bundling it
first, so run `npm run build:publish` after the tool's code changes.

- Reference files from the HTML by their folder path (`<img src="images/hero.jpg">`); the
  published post uses the CDN URL. Every file in `images/` and `docs/` is uploaded to the root of
  the CDN storage zone under its file name. Photos also get resized copies in `resized/`.
- A file whose name is already taken on the CDN stops the run. Rename it, or
  pass `--force` to overwrite.
- The first publish writes `entryId` into `post.json`. Publishing the folder again updates that
  entry; unchanged files are not re-uploaded.
- New posts can take up to an hour to appear, since pages regenerate hourly.

### Resized photos

The site serves small WebP copies of each `.jpg`, `.jpeg`, `.png` and `.webp` file at the root of
the CDN storage zone, 384, 640, 1200 and 1920 px wide, stored as
`resized/<width>/<original file name>.webp` (e.g. `resized/640/img_1094.jpg.webp`). Publishing
makes them for new photos. For photos already on the CDN:

```bash
# Count the photos missing a copy, without changing anything
npm run blog-post -- --resize-images --dry-run

# Make the missing copies
npm run blog-post -- --resize-images
```

Originals are only read. A photo that fails is listed at the end and the rest carry on; run the
command again to retry.

- A photo replaced under the same name can look old for up to 30 days because of caching, so prefer
  a new file name.
- If an original is replaced outside this tool, delete its four copies in `resized/` and run
  `--resize-images`.

### Deleting a post

```bash
# By entry ID, or by the post folder that published it
npm run blog-post -- --delete 3421 --dry-run
npm run blog-post -- --delete posts/my-trip
```

- Removes the entry, its attachment rows and its tag links in one transaction, after asking for
  confirmation (`--yes` skips the question). Tags themselves stay.
- An entry that has reader comments is never deleted; the tool says how many it has and stops.
- CDN files stay in place unless you pass `--purge-files`, which deletes the entry's files after
  the database delete, skipping any file another entry still uses. The resized copies of the
  deleted photos in `resized/` are deleted too.
- Deleting by folder resets `entryId` and `datePosted` in its `post.json`, so publishing the
  folder again creates a new entry.

### Editing a published post without its folder

```bash
# Rebuild posts/<title-as-folder-name>/ from raser.io, or choose the folder with --to
npm run blog-post -- --pull 3422
npm run blog-post -- --pull 3422 --to posts/portfolio
```

- Reads the post from the database (nothing is changed), downloads its files from the CDN, and
  turns CDN links to those files back into folder paths, so the folder can be edited and
  published again. `entryId` is filled in, so publishing it updates the same entry.
- Never touches a folder that already exists.
- Afterwards it checks the folder the way a publish would, and lists anything that publishing it
  unchanged would alter. Older posts can have files missing from the CDN (left as CDN links and
  reported) or an attachment listed twice (kept once).
- A pulled older post may keep seconds in `datePosted` (`"YYYY-MM-DD HH:MM:SS"`), so its exact
  time survives a republish.

Credentials come from 1Password, never from `.env` files: the script re-runs itself under
`op run --env-file=scripts/publish/publish.env`, which resolves the references in that file.
It needs the 1Password CLI (`op`) and an item holding `database_url`, `bunny_storage_host`,
`bunny_storage_zone` and `bunny_access_key`. The database user is `blog_publisher`, created once
with `scripts/publish/create-publisher-role.sql`.
