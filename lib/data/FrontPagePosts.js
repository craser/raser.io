// ABOUTME: Arranges the front page's posts: the hero is always the newest post, the pinned post (if any)
// ABOUTME: stands apart, and "Previously" holds up to five more, never the hero or the pinned post.

const PREVIOUSLY_LIMIT = 5;

/**
 * @param {Post[]} entries the newest posts, newest first
 * @param {Post|null} pinnedPost the newest flagged post, or null
 * @returns {{ latestPost: Post|null, pinnedPost: Post|null, recentPosts: Post[] }}
 */
export function arrangeFrontPage(entries, pinnedPost) {
    const latestPost = entries[0] ?? null;
    const pin = pinnedPost && pinnedPost.entryId !== latestPost?.entryId ? pinnedPost : null;
    const recentPosts = entries
        .slice(1)
        .filter(post => post.entryId !== pin?.entryId)
        .slice(0, PREVIOUSLY_LIMIT);
    return { latestPost, pinnedPost: pin, recentPosts };
}
