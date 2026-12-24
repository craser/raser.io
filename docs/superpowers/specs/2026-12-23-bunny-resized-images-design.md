# Resized Images on Bunny — Design

## Intent

The site asks Vercel to resize every photo. Chris is permanently over the free plan's monthly
quota and won't pay for more, so Vercel refuses new sizes. The site should serve small images
without using Vercel's image optimizer at all.

## Goals

- Photos load as small, ready-made copies from Bunny.
- Existing photos get copies from one command; new posts get them when published.

## Non-goals

- Changing originals or database records.
- AVIF copies, or resizing in the browser or on request.

## Anti-goals

- A page must never show a broken image because a copy is missing: it loads the original.
- A replaced photo's stored copies must never stay out of date. Caches can still show the old version
  for up to 30 days, as they already do for originals.

## Approaches considered

1. **Our own copies on Bunny (chosen by Chris).** No quota, and pages stay fast. Costs a one-time
   run, about 300 MB of storage, and a step in the publisher.
2. **Always load originals.** One line, but undoes the speed work from #75: 99 images are over
   1 MB and the largest is 13 MB.
3. **Vercel Pro or Bunny Optimizer.** Both cost money every month; ruled out.

## Design

**Copies.** Each photo gets four WebP copies, 384, 640, 1200 and 1920 px wide, at quality 75, stored
as `resized/<width>/<original file name>.webp` (e.g. `resized/640/img_1094.jpg.webp`). A photo
narrower than the width keeps its own size. EXIF rotation is applied. Keeping the whole original
name means `photo.PNG` and `photo.jpg` can't collide.

**Which images.** `.jpg`, `.jpeg`, `.png` and `.webp` files at the zone root, in any letter case.
GIFs (may be animated), SVGs, HEICs and map images (`maps/`, already small) are served as they are.

**Publishing.** Copies are uploaded before their original. If a copy fails, the original is not
uploaded either, so running the publish again redoes both; the other order could leave old copies
of a replaced photo in place for good. `--purge-files` deletes the copies with the original.

**Existing photos.** `npm run blog-post -- --resize-images [--dry-run]` compares the zone root with
the four `resized/` folders and makes whatever is missing. It carries on past a photo it can't
process, lists those at the end, and can be run again safely.

**Site.** `OptimizedImage` keeps `next/image` for `srcset` and lazy loading, with a loader that points at
the copies. Its fallback to the original stays.

**Order.** Add the command, run it, then switch the site over.
