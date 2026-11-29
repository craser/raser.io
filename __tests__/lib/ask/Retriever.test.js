// ABOUTME: Tests for the Retriever: tsquery building, rank fusion and hybrid retrieval.
// ABOUTME: Uses a Database-shaped fake that records statements and returns canned rows per query kind.

import Retriever, { toTsQuery, fuseRanks } from '@/lib/ask/Retriever';

function row(entryId, chunkIndex, extra = {}) {
    return {
        entry_id: String(entryId),
        chunk_index: chunkIndex,
        content: `chunk ${entryId}.${chunkIndex}`,
        title: `Post ${entryId}`,
        date_posted: `2020-01-0${entryId} 00:00:00.000000`,
        ...extra,
    };
}

function setup({ vectorRows = [], textRows = [] } = {}) {
    const statements = [];
    const database = {
        query: async (sql, params) => {
            const text = sql.replace(/\s+/g, ' ').trim();
            statements.push({ sql: text, params });
            if (text.includes('<=>')) return vectorRows;
            if (text.includes('@@')) return textRows;
            return [];
        },
    };
    const embedder = { embed: jest.fn(async () => ({ vectors: [[0.1, 0.2]], tokens: 7 })) };
    return { retriever: new Retriever({ database, embedder }), statements, embedder };
}

describe('toTsQuery', () => {
    it('lowercases and OR-joins alphanumeric words', () => {
        expect(toTsQuery('How did I track SMMT training?')).toBe('how | did | i | track | smmt | training');
    });

    it('returns null when there are no words', () => {
        expect(toTsQuery('?!')).toBeNull();
    });
});

describe('fuseRanks', () => {
    it('scores the sum of 1/(k + rank) with rank starting at 1', () => {
        const [first] = fuseRanks([[{ entryId: 1, chunkIndex: 0 }], [{ entryId: 1, chunkIndex: 0 }]], 60);
        expect(first.score).toBeCloseTo(2 / 61);
    });

    it('ranks an item first in both lists above one first in only one', () => {
        const fused = fuseRanks([
            [{ entryId: 2, chunkIndex: 0 }, { entryId: 1, chunkIndex: 0 }],
            [{ entryId: 1, chunkIndex: 0 }],
        ]);
        expect(fused.map(f => f.entryId)).toEqual([1, 2]);
        expect(fused[1].score).toBeCloseTo(1 / 61);
    });
});

describe('Retriever', () => {
    it('embeds previousQuestion and question together', async () => {
        const { retriever, embedder } = setup();
        await retriever.retrieve({ question: 'and then?', previousQuestion: 'first' });
        expect(embedder.embed).toHaveBeenCalledWith(['first\nand then?']);
    });

    it('embeds just the question when there is no previous one', async () => {
        const { retriever, embedder } = setup();
        await retriever.retrieve({ question: 'only' });
        expect(embedder.embed).toHaveBeenCalledWith(['only']);
    });

    it('issues a vector query and a text query with 20 candidates each', async () => {
        const { retriever, statements } = setup();
        const result = await retriever.retrieve({ question: 'running shoes' });
        const vector = statements.find(s => s.sql.includes('<=>'));
        const text = statements.find(s => s.sql.includes('@@'));
        expect(vector.sql).toContain('ORDER BY c.embedding <=> $1::VECTOR');
        expect(vector.sql).toContain('LIMIT 20');
        expect(vector.params).toEqual(['[0.1,0.2]']);
        expect(text.sql).toContain("search_text @@ to_tsquery('english', $1)");
        expect(text.sql).toContain('ORDER BY ts_rank(');
        expect(text.sql).toContain('LIMIT 20');
        expect(text.params).toEqual(['running | shoes']);
        expect(result.embeddingTokens).toBe(7);
    });

    it('still returns the vector results when the text query rejects', async () => {
        const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
        const embedder = { embed: async () => ({ vectors: [[0.1]], tokens: 3 }) };
        const database = {
            query: async (sql) => {
                if (sql.includes('@@')) throw new Error('syntax error in tsquery');
                return [row(1, 0)];
            },
        };
        const { posts } = await new Retriever({ database, embedder }).retrieve({ question: 'the' });
        expect(posts.map(p => p.entryId)).toEqual([1]);
        expect(spy).toHaveBeenCalledWith('ask: full-text query failed', expect.any(Error));
        spy.mockRestore();
    });

    it('returns empty results from retrieveTextOnly when the text query rejects', async () => {
        const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
        const database = { query: async () => { throw new Error('boom'); } };
        const result = await new Retriever({ database, embedder: {} }).retrieveTextOnly({ question: 'the' });
        expect(result).toEqual({ passages: [], posts: [], embeddingTokens: 0 });
        expect(spy).toHaveBeenCalled();
        spy.mockRestore();
    });

    it('skips the text query when the question has no words', async () => {
        const { retriever, statements } = setup();
        await retriever.retrieve({ question: '?!' });
        expect(statements.some(s => s.sql.includes('@@'))).toBe(false);
    });

    it('groups by post, sums scores, and returns top 5 posts and at most 8 passages', async () => {
        // post 1 has two top chunks; post 7 is also in the text list, lifting it above 2-4; 5 and 6 drop out
        const vectorRows = [row(1, 0), row(1, 1), row(2, 0), row(3, 0), row(4, 0), row(5, 0), row(6, 0), row(7, 0)];
        const textRows = [row(7, 0)];
        const { retriever } = setup({ vectorRows, textRows });
        const { passages, posts } = await retriever.retrieve({ question: 'anything' });
        expect(posts.map(p => p.entryId)).toEqual([1, 7, 2, 3, 4]);
        expect(posts[0]).toEqual({ entryId: 1, title: 'Post 1', datePosted: '2020-01-01 00:00:00.000000' });
        expect(passages.length).toBeLessThanOrEqual(8);
        expect(passages.every(p => [1, 2, 3, 4, 7].includes(p.entryId))).toBe(true);
        expect(passages[0]).toEqual({
            entryId: 7, title: 'Post 7', datePosted: '2020-01-07 00:00:00.000000', content: 'chunk 7.0',
        }); // chunk 7.0 is in both lists, so it is the best passage
    });

    it('caps passages at 8', async () => {
        const vectorRows = Array.from({ length: 12 }, (_, i) => row(1, i));
        const { retriever } = setup({ vectorRows });
        const { passages } = await retriever.retrieve({ question: 'anything' });
        expect(passages).toHaveLength(8);
    });

    it('retrieveTextOnly never embeds and reports zero tokens', async () => {
        const { retriever, embedder, statements } = setup({ textRows: [row(2, 0)] });
        const result = await retriever.retrieveTextOnly({ question: 'smmt' });
        expect(embedder.embed).not.toHaveBeenCalled();
        expect(statements.some(s => s.sql.includes('<=>'))).toBe(false);
        expect(result.embeddingTokens).toBe(0);
        expect(result.posts.map(p => p.entryId)).toEqual([2]);
    });
});
