/**
 * ABOUTME: Unit tests for PostRepository's pinned-post reads, using a fake Database that records its queries.
 * ABOUTME: Nothing here touches a real database.
 *
 * @jest-environment node
 */

import PostRepository from '@/lib/data/PostRepository';

function fakeDatabase(postRows = []) {
    const calls = [];
    return {
        calls,
        query: jest.fn(async (sql, params) => {
            calls.push({ sql, params });
            return sql.includes('FROM blog_entries') ? postRows : [];
        }),
    };
}

const ROW = { entry_id: 7, title: 'Pinned', date_posted: '2026-01-01 00:00:00.000000', image_file_type: 1 };

describe('PostRepository#getPinnedPost', () => {
    it('selects the newest pinned post and returns it mapped', async () => {
        const database = fakeDatabase([ROW]);
        const post = await new PostRepository(database).getPinnedPost();

        const { sql } = database.calls[0];
        expect(sql).toContain('WHERE pinned');
        expect(sql).toContain('ORDER BY date_posted DESC, entry_id ASC');
        expect(sql).toContain('LIMIT 1');
        expect(post).toMatchObject({ entryId: 7, title: 'Pinned', imageFileType: 'image', attachments: [], tags: [] });
        expect(post).not.toHaveProperty('pinned');
    });

    it('loads attachments and tags for the pinned post', async () => {
        const database = fakeDatabase([ROW]);
        await new PostRepository(database).getPinnedPost();
        expect(database.calls).toHaveLength(3);
    });

    it('returns null, and skips attachments and tags, when nothing is pinned', async () => {
        const database = fakeDatabase([]);
        expect(await new PostRepository(database).getPinnedPost()).toBeNull();
        expect(database.calls).toHaveLength(1);
    });
});

describe('PostRepository#getEntries skipPinned', () => {
    it('leaves out only the newest pinned post', async () => {
        const database = fakeDatabase([]);
        await new PostRepository(database).getEntries(0, 5, { skipPinned: true });

        const { sql, params } = database.calls[0];
        expect(sql).toContain('IS DISTINCT FROM');
        expect(sql).toContain('SELECT entry_id FROM blog_entries WHERE pinned ORDER BY date_posted DESC, entry_id ASC LIMIT 1');
        expect(params).toEqual([5, 0]);
    });

    it('does not mention pinned by default', async () => {
        const database = fakeDatabase([]);
        await new PostRepository(database).getEntries(0, 5);
        expect(database.calls[0].sql).not.toContain('pinned');
    });
});
