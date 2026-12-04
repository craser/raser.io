/**
 * ABOUTME: Tests for reading one published post, with its pinned flag, through the publisher's database pool.
 * ABOUTME: Uses a fake pool that answers the statements PostRepository and PostReader send.
 *
 * @jest-environment node
 */

import PostReader from '@/lib/publish/PostReader';

function fakePool({ entry = null, pinned = false } = {}) {
    return {
        query: jest.fn(async (sql) => {
            if (/FROM blog_entries WHERE entry_id = \$1/.test(sql) && !/pinned/.test(sql)) {
                return { rows: entry ? [entry] : [] };
            }
            if (/SELECT pinned FROM blog_entries/.test(sql)) {
                return { rows: entry ? [{ pinned }] : [] };
            }
            return { rows: [] };
        })
    };
}

const ROW = {
    entry_id: 3422,
    title: 'This Site is Not a Portfolio',
    intro: '<p>i</p>',
    body: null,
    date_posted: '2026-11-16 21:54:00.000000',
    image_file_name: null,
    image_file_type: null
};

describe('PostReader', () => {
    test('reads the post the way the site does, adding its pinned flag', async () => {
        const post = await new PostReader({ pool: fakePool({ entry: ROW, pinned: true }) }).getPost(3422);

        expect(post).toMatchObject({ entryId: 3422, title: 'This Site is Not a Portfolio', pinned: true, attachments: [], tags: [] });
    });

    test('answers null for an entry that does not exist', async () => {
        expect(await new PostReader({ pool: fakePool() }).getPost(99)).toBeNull();
    });
});
