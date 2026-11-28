// ABOUTME: GET /api/entries/[id]/prev - returns the previous (chronologically older) blog entry.
// ABOUTME: Returns 404 if the given post is already the oldest. Responses are cached at the CDN.

import PostRepository from '@/lib/data/PostRepository';
import { cachedJson, cachedNotFound } from '@/lib/api/CachedResponses';

export async function GET(request, props) {
    const params = await props.params;
    const prev = await PostRepository.getInstance().getPrevPost(params.id);
    if (!prev) {
        return cachedNotFound();
    }
    return cachedJson(prev);
}
