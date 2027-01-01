# Pinned Post section on the front page

## Intent

The front page's "Listening" column gives way to a "Pinned Post" section, so a pinned post gets its
own spot with the whole intro rather than a card's 20-word blurb in "Previously". Its section title
sits on the standard green, so the section stands out as the pinned one.

## Goals

- A "Pinned Post" `PageSection` in the front page's second row, where "Listening" is today.
- The card shows, in order: the title image, the headline (linked to the post), the date and read
  time, the whole intro (rendered HTML, as on the post page), then a footer with the "continue" link.
- The section title's column is green (`--theme-pinned-band-bg`) with its text in the section's own background colour (`--theme-panel-bg`),
  full height, like the pinned label today. High contrast already has its own values for both.
- The pinned post no longer appears in "Previously", which always shows up to five other posts.
- The section is hidden, with the row back to two columns, when no post is pinned or the pinned post
  is the latest post (already in the hero).

## Non-goals

- Removing `RecentTracks` or the `showRecentTracks` flag. They stay in the code, unused on the front
  page, for later use.
- Changing the post page, the archive, or how a post gets pinned. The `PinnedPost` wrapper stays: the
  archive (`LogEntries`) still shows its pinned post in it.

## Approaches

1. **A new `PinnedPostSection` built on `PageSection`, with a generic `highlighted` prop on
   `PageSection` for the green title.** Picked: it reuses the section shell and its sticky vertical
   title, and the prop can highlight any section later.
2. Keep the pinned card inside "Previously" and give it the full intro there. Rejected: Chris wants
   its own section in Listening's place.
3. Style the green title from the new section's own stylesheet. Rejected: CSS Modules can't reach
   `PageSection`'s title class from another module without global selectors.

## Design

- `components/frontpage/PinnedPostSection.jsx`: renders nothing without a post; otherwise a
  `PageSection` titled "Pinned Post", `highlighted`, holding the card above.
- The headline is an ordinary link, not stretched over the card like the "Previously" cards: the full
  intro can hold its own links and videos, which a stretched link would cover. "continue" is a real
  link to the post, shown when the post has a body (as `Post.jsx` does).
- `FrontLandingLayout`: the `listening` slot becomes a `pinned` slot, in the middle column on desktop
  and right under the hero on mobile; still hidden when empty.
- `arrangeFrontPage`: the pin (if not the latest post) is left out of `recentPosts`, which always
  holds up to five posts. The page reads 7 newest posts so five remain when the pin is among them.
- `PreviousPosts` drops its `pinnedPost` prop.

## Left to the builder

- Tests (TDD) for `PinnedPostSection`, `PageSection`'s `highlighted`, `arrangeFrontPage`, the page,
  and the end-to-end specs that cover Listening and the pinned card in "Previously".
- Card spacing, reusing the "Previously" card styles where they fit.
