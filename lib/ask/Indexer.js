// ABOUTME: Brings the post_chunks index up to date with the blog posts, embedding only posts whose text changed.
// ABOUTME: A post is unchanged when its chunk hashes equal the stored ones, so re-running costs nothing.

import { chunkPost } from '@/lib/ask/Chunker';

export default class Indexer {
    #postIndex;
    #embedder;
    #log;

    /**
     * @param postIndex {PostIndex}
     * @param embedder {Embedder}
     * @param log {Function} [log] called with one progress line at a time
     */
    constructor({ postIndex, embedder, log = () => {} }) {
        this.#postIndex = postIndex;
        this.#embedder = embedder;
        this.#log = log;
    }

    /**
     * @param entryId {number} [entryId] sync just this post
     * @returns {Promise<{checked: number, reindexed: number, embeddingTokens: number}>}
     */
    async sync({ entryId } = {}) {
        const posts = await this.#postIndex.listPosts(entryId);
        let reindexed = 0;
        let embeddingTokens = 0;
        for (const post of posts) {
            const chunks = chunkPost(post);
            const stored = await this.#postIndex.chunkHashes(post.entryId);
            const hashes = chunks.map(chunk => chunk.contentHash);
            if (hashes.length === stored.length && hashes.every((hash, i) => hash === stored[i])) {
                continue;
            }
            let embedded = [];
            if (chunks.length > 0) {
                const { vectors, tokens } = await this.#embedder.embed(chunks.map(chunk => chunk.content));
                embeddingTokens += tokens;
                embedded = chunks.map((chunk, i) => ({ ...chunk, embedding: vectors[i] }));
            }
            await this.#postIndex.replaceChunks(post.entryId, embedded);
            reindexed += 1;
            this.#log(`Indexed entry ${post.entryId} (${embedded.length} chunks)`);
        }
        return { checked: posts.length, reindexed, embeddingTokens };
    }
}
