// ABOUTME: Tests that Indexer re-embeds only posts whose chunk hashes changed.
// ABOUTME: Uses fake PostIndex and Embedder objects and the real chunker.

import Indexer from '@/lib/ask/Indexer';
import { chunkPost } from '@/lib/ask/Chunker';

function post(entryId, body) {
    return { entryId, title: `Post ${entryId}`, datePosted: '2020-01-02 03:04:05.000000', intro: '', body };
}

function setup({ posts, stored = {} }) {
    const replaced = [];
    const embedded = [];
    const postIndex = {
        listPosts: async (entryId) => posts.filter(p => entryId == null || p.entryId === entryId),
        chunkHashes: async (entryId) => stored[entryId] ?? [],
        replaceChunks: async (entryId, chunks) => { replaced.push({ entryId, chunks }); },
    };
    const embedder = {
        embed: async (texts) => {
            embedded.push(texts);
            return { vectors: texts.map((_, i) => [i]), tokens: texts.length * 10 };
        },
    };
    return { indexer: new Indexer({ postIndex, embedder }), replaced, embedded };
}

const hashesOf = p => chunkPost(p).map(c => c.contentHash);

describe('Indexer', () => {
    it('skips a post whose chunk hashes match the stored ones', async () => {
        const p = post(1, '<p>Hello world.</p>');
        const { indexer, replaced, embedded } = setup({ posts: [p], stored: { 1: hashesOf(p) } });

        const result = await indexer.sync();

        expect(embedded).toHaveLength(0);
        expect(replaced).toHaveLength(0);
        expect(result).toEqual({ checked: 1, reindexed: 0, embeddingTokens: 0 });
    });

    it('embeds all chunks of a changed post and attaches the embeddings', async () => {
        const p = post(1, '<p>Hello world.</p>');
        const { indexer, replaced, embedded } = setup({ posts: [p], stored: { 1: ['old'] } });

        const result = await indexer.sync();

        const chunks = chunkPost(p);
        expect(embedded).toEqual([chunks.map(c => c.content)]);
        expect(replaced).toEqual([
            { entryId: 1, chunks: chunks.map((c, i) => ({ ...c, embedding: [i] })) },
        ]);
        expect(result).toEqual({ checked: 1, reindexed: 1, embeddingTokens: chunks.length * 10 });
    });

    it('clears the rows of a post that now has no chunks', async () => {
        const p = post(2, '');
        const { indexer, replaced, embedded } = setup({ posts: [p], stored: { 2: ['old'] } });

        const result = await indexer.sync();

        expect(embedded).toHaveLength(0);
        expect(replaced).toEqual([{ entryId: 2, chunks: [] }]);
        expect(result).toEqual({ checked: 1, reindexed: 1, embeddingTokens: 0 });
    });

    it('syncs only the requested entry', async () => {
        const posts = [post(4, '<p>Four.</p>'), post(5, '<p>Five.</p>')];
        const { indexer, replaced } = setup({ posts });

        const result = await indexer.sync({ entryId: 5 });

        expect(replaced.map(r => r.entryId)).toEqual([5]);
        expect(result.checked).toBe(1);
    });
});
