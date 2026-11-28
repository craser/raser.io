// ABOUTME: GET /api/entries/[id] - returns a single blog entry by entryId.
// ABOUTME: Returns 404 if the entry does not exist. Responses are cached at the CDN.

import PostRepository from '@/lib/data/PostRepository';
import { cachedJson, cachedNotFound } from '@/lib/api/CachedResponses';

export async function GET(request, props) {
    const params = await props.params;
    const post = await PostRepository.getInstance().getPostById(params.id);
    if (!post) {
        return cachedNotFound();
    }
    return cachedJson(post);
}
