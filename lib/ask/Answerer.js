// ABOUTME: Streams an answer from the model as Chris, filtering the citation marker out of the visible text.
// ABOUTME: Yields text deltas, then returns the cited entry ids and the token usage for cost accounting.

import { ANSWER_MODEL, MAX_OUTPUT_TOKENS } from '@/lib/ask/config';
import CitationFilter from '@/lib/ask/CitationFilter';
import { buildPrompt } from '@/lib/ask/prompt';

export default class Answerer {
    constructor({ openai }) {
        this.openai = openai;
    }

    /**
     * @returns {AsyncGenerator<{type: 'delta', text: string}, {citedIds: number[], usage: {inputTokens: number, cachedTokens: number, outputTokens: number}}>}
     */
    async *answer({ passages, history, question }) {
        const { instructions, input } = buildPrompt({ passages, history, question });
        const stream = await this.openai.responses.create({
            model: ANSWER_MODEL,
            instructions,
            input,
            max_output_tokens: MAX_OUTPUT_TOKENS,
            stream: true,
        });
        const filter = new CitationFilter();
        let usage = null;
        for await (const event of stream) {
            if (event.type === 'response.output_text.delta') {
                const text = filter.push(event.delta);
                if (text) {
                    yield { type: 'delta', text };
                }
            } else if (event.type === 'response.completed' || event.type === 'response.incomplete') {
                const u = event.response.usage;
                usage = {
                    inputTokens: u.input_tokens,
                    cachedTokens: u.input_tokens_details?.cached_tokens ?? 0,
                    outputTokens: u.output_tokens,
                };
            } else if (event.type === 'error') {
                throw new Error(`OpenAI stream error: ${event.message}`);
            } else if (event.type === 'response.failed') {
                throw new Error(`OpenAI response failed: ${event.response?.error?.message ?? 'unknown'}`);
            }
        }
        if (!usage) {
            throw new Error('stream ended without a final response');
        }
        const rest = filter.end();
        if (rest) {
            yield { type: 'delta', text: rest };
        }
        return { citedIds: filter.citedIds(), usage };
    }
}
