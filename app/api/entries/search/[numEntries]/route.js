// ABOUTME: GET /api/entries/search/[numEntries] - returns compact search stubs for up to numEntries posts.
// ABOUTME: A non-numeric count returns every post; the search UI itself uses /api/entries/search.

import PostRepository from '@/lib/data/PostRepository';
import { cachedJson } from '@/lib/api/CachedResponses';

export async function GET(request, props) {
    const params = await props.params;
    const parsed = parseInt(params.numEntries, 10);
    const numEntries = isNaN(parsed) ? undefined : parsed;
    const stubs = await PostRepository.getInstance().getSearchStubs(numEntries);
    return cachedJson(stubs);
}
