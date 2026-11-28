// ABOUTME: GET /api/entries/search/[numEntries] - returns compact search stubs for up to numEntries posts.
// ABOUTME: Used by the client-side search feature to build a local search index; cached at the CDN.

import PostRepository from '@/lib/data/PostRepository';
import { cachedJson } from '@/lib/api/CachedResponses';

const DEFAULT_NUM_ENTRIES = 1000;

export async function GET(request, props) {
    const params = await props.params;
    const parsed = parseInt(params.numEntries, 10);
    const numEntries = isNaN(parsed) ? DEFAULT_NUM_ENTRIES : parsed;
    const stubs = await PostRepository.getInstance().getSearchStubs(numEntries);
    return cachedJson(stubs);
}
