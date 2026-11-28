// ABOUTME: Turns texts into embedding vectors through an injected OpenAI client, in batches.
// ABOUTME: Reports the tokens used so callers can account for the cost.

import { EMBEDDING_MODEL } from '@/lib/ask/config';

const BATCH_SIZE = 100;

export default class Embedder {
    #openai;

    /**
     * @param openai {{embeddings: {create: Function}}} an OpenAI client
     */
    constructor({ openai }) {
        this.#openai = openai;
    }

    /**
     * @param texts {string[]}
     * @returns {Promise<{vectors: number[][], tokens: number}>} vectors in the order of texts
     */
    async embed(texts) {
        const vectors = [];
        let tokens = 0;
        for (let start = 0; start < texts.length; start += BATCH_SIZE) {
            const response = await this.#openai.embeddings.create({
                model: EMBEDDING_MODEL,
                input: texts.slice(start, start + BATCH_SIZE),
            });
            const ordered = [...response.data].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
            vectors.push(...ordered.map(item => item.embedding));
            tokens += response.usage?.prompt_tokens ?? 0;
        }
        return { vectors, tokens };
    }
}
