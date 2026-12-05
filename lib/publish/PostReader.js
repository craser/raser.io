// ABOUTME: Reads one published post, with its attachments, tags and pinned flag, through the publisher's database pool.
// ABOUTME: Reuses PostRepository so the post comes back exactly as the site itself reads it.

import PostRepository from '@/lib/data/PostRepository';

export default class PostReader {
    #pool;
    #repository;

    /**
     * @param pool {{query: Function}} a pg Pool
     */
    constructor({ pool }) {
        this.#pool = pool;
        this.#repository = new PostRepository({
            query: async (sql, params = []) => (await pool.query(sql, params)).rows
        });
    }

    /**
     * @returns {Promise<Object|null>} the post as PostRepository#getPostById returns it, plus pinned; null if there is none
     */
    async getPost(entryId) {
        const post = await this.#repository.getPostById(entryId);
        if (!post) {
            return null;
        }
        const { rows } = await this.#pool.query('SELECT pinned FROM blog_entries WHERE entry_id = $1', [post.entryId]);
        return { ...post, pinned: rows[0]?.pinned === true };
    }
}
