// ABOUTME: GET /api/entries/[id]/next - returns the next (chronologically newer) blog entry.
// ABOUTME: Returns 404 if the given post is already the newest. Responses are cached at the CDN.

import PostRepository from '@/lib/data/PostRepository';
import { cachedJson, cachedNotFound } from '@/lib/api/CachedResponses';

export async function GET(request, props) {
    const params = await props.params;
    const next = await PostRepository.getInstance().getNextPost(params.id);
    if (!next) {
        return cachedNotFound();
    }
    return cachedJson(next);
}
