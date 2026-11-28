// ABOUTME: Tests that Embedder batches texts, keeps input order and sums token usage.
// ABOUTME: Uses a fake OpenAI client; no network.

import Embedder from '@/lib/ask/Embedder';
import { EMBEDDING_MODEL } from '@/lib/ask/config';

function fakeOpenai() {
    const calls = [];
    return {
        calls,
        embeddings: {
            create: async ({ model, input }) => {
                calls.push({ model, input });
                return {
                    data: input.map(text => ({ embedding: [Number(text.slice(1))] })),
                    usage: { prompt_tokens: input.length * 2 },
                };
            },
        },
    };
}

describe('Embedder', () => {
    it('sends batches of at most 100 texts and keeps input order', async () => {
        const openai = fakeOpenai();
        const texts = Array.from({ length: 250 }, (_, i) => `t${i}`);

        const { vectors, tokens } = await new Embedder({ openai }).embed(texts);

        expect(openai.calls.map(c => c.input.length)).toEqual([100, 100, 50]);
        expect(openai.calls.every(c => c.model === EMBEDDING_MODEL)).toBe(true);
        expect(vectors.map(v => v[0])).toEqual(texts.map((_, i) => i));
        expect(tokens).toBe(500);
    });

    it('makes no call for no texts', async () => {
        const openai = fakeOpenai();

        const result = await new Embedder({ openai }).embed([]);

        expect(result).toEqual({ vectors: [], tokens: 0 });
        expect(openai.calls).toHaveLength(0);
    });
});
