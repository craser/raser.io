// ABOUTME: GET /api/entries/latest/[page] - returns one page of blog entries, newest first.
// ABOUTME: Query params: pageSize (default 10), excludeEntryId to leave one post out. Page is zero-indexed. Cached at the CDN.

import PostRepository from '@/lib/data/PostRepository';
import { cachedJson } from '@/lib/api/CachedResponses';

const DEFAULT_PAGE_SIZE = 10;

export async function GET(request, props) {
    const params = await props.params;
    const parsedPage = parseInt(params.page, 10);
    const page = isNaN(parsedPage) ? 0 : parsedPage;
    const searchParams = new URL(request.url).searchParams;
    const pageSize = parseInt(searchParams.get('pageSize'), 10) || DEFAULT_PAGE_SIZE;
    const parsedExclude = parseInt(searchParams.get('excludeEntryId'), 10);
    const excludeEntryId = isNaN(parsedExclude) ? null : parsedExclude;
    const posts = await PostRepository.getInstance().getEntries(page, pageSize, { excludeEntryId });
    return cachedJson(posts);
}
