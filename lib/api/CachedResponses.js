// ABOUTME: Builds /api/entries responses with the Cache-Control headers the Vercel CDN caches on.
// ABOUTME: Found posts cache for the ISR interval; 404s go stale within a minute so new posts appear promptly.

import { NextResponse } from 'next/server';

/**
 * Posts only need to be as fresh as the prerendered pages, which revalidate hourly
 * (siteconfig.json staticGeneration.prerender.revalidateSeconds). Past that, the CDN serves
 * the stale copy while it fetches a new one.
 */
export const CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=86400';

/**
 * A miss can turn into a hit when a post is published (the newest post gains a "next"), so
 * 404s go stale within a minute. Serving the stale copy while the CDN refreshes it in the
 * background means a quiet page, like the newest post's "next" lookup, rarely waits on the
 * database, and a new post still shows up on the second request after that minute.
 */
export const NOT_FOUND_CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=86400';

export function cachedJson(body) {
    return NextResponse.json(body, { headers: { 'Cache-Control': CACHE_CONTROL } });
}

export function cachedNotFound() {
    return new NextResponse(null, { status: 404, headers: { 'Cache-Control': NOT_FOUND_CACHE_CONTROL } });
}
