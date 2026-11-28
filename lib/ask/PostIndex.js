// ABOUTME: Reads posts and keeps their embedded passages (post_chunks) in the database.
// ABOUTME: Also prunes the ask_requests ledger; uses a raw pg Pool like PostWriter.

export default class PostIndex {
    #pool;

    /**
     * @param pool {{query: Function, connect: Function}} a pg Pool
     */
    constructor({ pool }) {
        this.#pool = pool;
    }

    /**
     * @param entryId {number} [entryId] limits the result to one post
     * @returns {Promise<Array<{entryId: number, title: string, datePosted: string, intro: string, body: string}>>}
     */
    async listPosts(entryId) {
        const columns = `SELECT entry_id, title, intro, body,
                to_char(date_posted, 'YYYY-MM-DD HH24:MI:SS.US') AS date_posted
             FROM blog_entries`;
        const { rows } = entryId == null
            ? await this.#pool.query(`${columns} ORDER BY entry_id`)
            : await this.#pool.query(`${columns} WHERE entry_id = $1`, [entryId]);
        return rows.map(row => ({
            entryId: Number(row.entry_id),
            title: row.title,
            datePosted: row.date_posted,
            intro: row.intro,
            body: row.body,
        }));
    }

    /**
     * @returns {Promise<string[]>} the content hashes of the entry's stored chunks, in chunk order
     */
    async chunkHashes(entryId) {
        const { rows } = await this.#pool.query(
            'SELECT content_hash FROM post_chunks WHERE entry_id = $1 ORDER BY chunk_index',
            [entryId]
        );
        return rows.map(row => row.content_hash);
    }

    /**
     * Replaces all of the entry's chunks in one transaction.
     *
     * @param chunks {Array<{chunkIndex: number, content: string, contentHash: string, embedding: number[]}>}
     */
    async replaceChunks(entryId, chunks) {
        const client = await this.#pool.connect();
        try {
            await client.query('BEGIN');
            await client.query('DELETE FROM post_chunks WHERE entry_id = $1', [entryId]);
            for (const chunk of chunks) {
                await client.query(
                    `INSERT INTO post_chunks (entry_id, chunk_index, content, content_hash, embedding, search_text)
                     VALUES ($1, $2, $3, $4, $5::VECTOR, to_tsvector('english', $3))`,
                    [entryId, chunk.chunkIndex, chunk.content, chunk.contentHash, `[${chunk.embedding.join(',')}]`]
                );
            }
            await client.query('COMMIT');
        } catch (error) {
            await client.query('ROLLBACK').catch(() => {});
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Deletes ledger rows older than the given time.
     *
     * @param olderThan {Date}
     * @returns {Promise<number>} how many rows were deleted
     */
    async pruneLedger(olderThan) {
        const result = await this.#pool.query('DELETE FROM ask_requests WHERE created_at < $1', [olderThan]);
        return result.rowCount;
    }
}
