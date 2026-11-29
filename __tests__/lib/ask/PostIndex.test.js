// ABOUTME: Tests PostIndex's SQL and transaction handling against the fake pool.
// ABOUTME: Checks the statements sent, not a real database.

import PostIndex from '@/lib/ask/PostIndex';
import { fakeDatabase } from '../publish/support/fakeDatabase';

const chunks = [
    { chunkIndex: 0, content: 'first', contentHash: 'h0', embedding: [0.1, 0.2] },
    { chunkIndex: 1, content: 'second', contentHash: 'h1', embedding: [0.3, 0.4] },
];

describe('PostIndex', () => {
    describe('replaceChunks', () => {
        it('deletes then inserts every chunk inside one transaction', async () => {
            const db = fakeDatabase();

            await new PostIndex({ pool: db.pool }).replaceChunks(7, chunks);

            const sql = db.sql();
            expect(sql[0]).toBe('BEGIN');
            expect(sql[1]).toMatch(/^DELETE FROM post_chunks WHERE entry_id = \$1$/);
            expect(sql[2]).toMatch(/^INSERT INTO post_chunks/);
            expect(sql[2]).toContain('$5::VECTOR');
            expect(sql[2]).toContain("to_tsvector('english', $3)");
            expect(sql[3]).toMatch(/^INSERT INTO post_chunks/);
            expect(sql[4]).toBe('COMMIT');
            expect(db.statements[1].params).toEqual([7]);
            expect(db.statements[2].params).toEqual([7, 0, 'first', 'h0', '[0.1,0.2]']);
            expect(db.statements[3].params).toEqual([7, 1, 'second', 'h1', '[0.3,0.4]']);
            expect(db.releases()).toBe(1);
        });

        it('rolls back and rethrows when an insert fails', async () => {
            const boom = new Error('boom');
            const db = fakeDatabase({ failures: [{ match: /^INSERT INTO post_chunks/, error: boom }] });

            await expect(new PostIndex({ pool: db.pool }).replaceChunks(7, chunks)).rejects.toBe(boom);

            expect(db.sql()).toContain('ROLLBACK');
            expect(db.sql()).not.toContain('COMMIT');
            expect(db.releases()).toBe(1);
        });
    });

    describe('listPosts', () => {
        const row = { entry_id: '3087', title: 'T', intro: 'I', body: 'B', date_posted: '2020-01-02 03:04:05.000000' };

        it('filters by entry id and maps to camelCase', async () => {
            const db = fakeDatabase({ responses: [{ match: /FROM blog_entries/, rows: [row] }] });

            const posts = await new PostIndex({ pool: db.pool }).listPosts(3087);

            expect(db.statements[0].sql).toContain('WHERE entry_id = $1');
            expect(db.statements[0].params).toEqual([3087]);
            expect(posts).toEqual([
                { entryId: 3087, title: 'T', datePosted: '2020-01-02 03:04:05.000000', intro: 'I', body: 'B' },
            ]);
        });

        it('returns all posts without an entry id', async () => {
            const db = fakeDatabase({ responses: [{ match: /FROM blog_entries/, rows: [row, row] }] });

            const posts = await new PostIndex({ pool: db.pool }).listPosts();

            expect(db.statements[0].sql).not.toContain('WHERE');
            expect(posts).toHaveLength(2);
        });
    });

    it('chunkHashes returns hashes in chunk order', async () => {
        const db = fakeDatabase({ responses: [{ match: /FROM post_chunks/, rows: [{ content_hash: 'a' }, { content_hash: 'b' }] }] });

        expect(await new PostIndex({ pool: db.pool }).chunkHashes(4)).toEqual(['a', 'b']);
        expect(db.statements[0].sql).toContain('ORDER BY chunk_index');
        expect(db.statements[0].params).toEqual([4]);
    });

    it('pruneLedger deletes older rows and returns the count', async () => {
        const db = fakeDatabase({ responses: [{ match: /^DELETE FROM ask_requests/, rows: [], rowCount: 12 }] });
        const cutoff = new Date('2026-01-01T00:00:00Z');

        expect(await new PostIndex({ pool: db.pool }).pruneLedger(cutoff)).toBe(12);
        expect(db.statements[0].sql).toBe('DELETE FROM ask_requests WHERE created_at < $1');
        expect(db.statements[0].params).toEqual([cutoff]);
    });
});
