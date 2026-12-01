// ABOUTME: Trims posts down to what a post listing (the archive, a tag page) renders.
// ABOUTME: Listings show each post's intro, never its body, so the body is left out of their page data.

/**
 * Whether the post has a body beyond its intro. A listed post's body is gone, so it
 * answers from the hasBody flag toListedPost left on it.
 */
export function hasBody(post) {
    if (typeof post?.body === 'string') {
        return post.body.trim().length > 0;
    }
    return Boolean(post?.hasBody);
}

/**
 * Returns a copy of the post with its body left out (null), noting in hasBody whether
 * it had one, so the listing can still offer a link to the rest.
 */
export function toListedPost(post) {
    return { ...post, body: null, hasBody: hasBody(post) };
}
