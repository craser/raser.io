// ABOUTME: GET /api/entries/search - returns compact search stubs for every post, newest first.
// ABOUTME: The client-side search feature builds its local index from these; cached at the CDN.

import PostRepository from '@/lib/data/PostRepository';
import { cachedJson } from '@/lib/api/CachedResponses';

export async function GET() {
    const stubs = await PostRepository.getInstance().getSearchStubs();
    return cachedJson(stubs);
}
