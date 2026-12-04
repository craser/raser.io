# Pinned Post — Design

## Intent

Chris wants to choose one post that always sits at the top of the "Previously" section on the
front page and at the top of `/archive`, however old it is. Pinning is meant to keep a chosen
post visible without republishing or redating it.

## Goals

- A pinned post shows first under "Previously" and first on `/archive`.
- It looks distinct: a green left border with "PINNED POST" running vertically beside it,
  styled like the section titles in `PageSection`.
- Pinning lives with the post in the database and is set through the normal publish flow.

## Non-goals

- Showing more than one pinned post at a time. (Several may be flagged; only the newest is
  shown as pinned.)
- Pinning on tag pages, in the RSS feed, or in next/prev navigation. These keep showing the
  post in its date order.

## Anti-goals

- The pinned post must never appear twice in the same list. On `/archive` that includes the
  pages loaded as you scroll.

## Approaches considered

1. **A `pinned` tag.** No schema change, but tags are for topics: it would need hiding in tag
   lists and on `/tags/pinned`.
2. **A `pinned` column on `blog_entries` (chosen by Chris).** Cleanest data model. It costs a
   hand-run migration and a new field in the publish tooling.
3. **A config value holding the entry ID** (`siteconfig.json` or a LaunchDarkly flag). Lives
   away from the post, and IDs have to be looked up by hand.

## Design

**Schema.** Run by hand in the CockroachDB SQL shell, the same way as the other scripts in
`scripts/` (`scripts/pinned/add-pinned-column.sql`):
`ALTER TABLE blog_entries ADD COLUMN pinned BOOL NOT NULL DEFAULT false`. Any number of rows may
be `true`; there is no uniqueness constraint. The existing `blog_publisher` UPDATE grant already
covers the column.

**Which post is pinned.** Of the posts with `pinned = true`, the newest by the usual post order
(`date_posted DESC, entry_id ASC`) is *the* pinned post, and query and display logic treat it as
the only one. Other posts flagged `pinned` show as ordinary posts in date order. So unpinning,
editing or deleting the current pinned post falls back to the next newest flagged post rather
than leaving nothing pinned (Chris's call).

**Publishing.** `post.json` gets an optional `"pinned": true`. Validation accepts only a
boolean. `PostWriter` writes the flag for that post only and never touches other posts. A post
published without the flag is written as unpinned, so `post.json` stays the source of truth.

**Reading.** `PostRepository` gets a `getPinnedPost()` method that returns the pinned post as
defined above, or null. Posts expose `pinned` only in the sense of "is *the* pinned post", so
older flagged posts render normally. The listings used by the front page and the archive leave
the pinned post out of their
date-ordered pages, including the paging API that `LogEntries` calls as you scroll. `getEntries`
callers that should keep date order (RSS, prerendering of `/archive/[postId]`) are unchanged.

**Front page.** The hero always shows the newest post, pinned or not (Chris's call).
"Previously" shows the pinned post first (when there is one), then the next newest posts after
the hero, skipping the pinned post. So if the pinned post is recent enough that it would
otherwise land among those posts, it moves to the top and is not repeated below (Chris's
call); the section still holds 5 posts in total. When
the newest post *is* the pinned post, it appears only in the hero, and "Previously" shows the
next posts in date order with no pinned entry (Chris's call), so nothing appears twice.

**Archive.** The first page shows the pinned post first, then posts in date order without it.

**Look.** A `PinnedPost` wrapper with a green left border (`--theme-info-color`) and a
vertical, uppercase, monospace "Pinned post" label, like the `PageSection` titles. It uses
semantic markup: the label is real text that screen readers hear, not CSS-generated content.

## Calls made by Claude (correct any)

- "Previously" keeps its current length: pinned post + 4 others, rather than + 5.
- The migration ships as a SQL script run by hand, like `scripts/ask/create-ask-tables.sql`.
  Chris runs it on production before deploying.
- Unpinning is done by removing the flag from `post.json` and republishing, or by SQL; the
  previous flagged post (if any) then becomes the pinned post.

## Left to the builder

- How the "exclude pinned" option is passed through the repository and the paging API.
- Test layout, following the existing `__tests__` structure.
