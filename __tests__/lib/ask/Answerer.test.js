// ABOUTME: Tests that Answerer streams filtered text, reports usage and citations, and surfaces stream failures.
// ABOUTME: Uses a fake openai.responses.create that returns an async iterable of events.

import Answerer from '@/lib/ask/Answerer';

const passages = [{ entryId: 1, title: 'T', datePosted: '2020-01-02 00:00:00.000000', content: 'c' }];

function fakeOpenai(events, { throwAfter } = {}) {
    const create = jest.fn(async () => ({
        async *[Symbol.asyncIterator]() {
            for (const e of events) {
                yield e;
            }
            if (throwAfter) {
                throw throwAfter;
            }
        },
    }));
    return { responses: { create } };
}

async function run(generator) {
    const deltas = [];
    for (;;) {
        const { value, done } = await generator.next();
        if (done) {
            return { deltas, result: value };
        }
        deltas.push(value);
    }
}

const delta = (d) => ({ type: 'response.output_text.delta', delta: d });
const completed = {
    type: 'response.completed',
    response: { usage: { input_tokens: 100, input_tokens_details: { cached_tokens: 40 }, output_tokens: 20 } },
};

describe('Answerer model', () => {
    it('asks for the model it was given', async () => {
        const openai = fakeOpenai([completed]);
        await run(new Answerer({ openai, model: 'gpt-5.6-luna' }).answer({ passages, history: [], question: 'q' }));
        expect(openai.responses.create).toHaveBeenCalledWith(expect.objectContaining({ model: 'gpt-5.6-luna' }));
    });

    it('defaults to gpt-6-luna', async () => {
        const openai = fakeOpenai([completed]);
        await run(new Answerer({ openai }).answer({ passages, history: [], question: 'q' }));
        expect(openai.responses.create).toHaveBeenCalledWith(expect.objectContaining({ model: 'gpt-6-luna' }));
    });
});

describe('Answerer', () => {
    it('yields filtered deltas and returns citations and usage', async () => {
        const openai = fakeOpenai([delta('I rode '), delta('a lot. [[sour'), delta('ces: 1]]'), completed]);
        const { deltas, result } = await run(new Answerer({ openai }).answer({ passages, history: [], question: 'q' }));
        expect(deltas.map((d) => d.text).join('')).toBe('I rode a lot. ');
        expect(deltas.every((d) => d.type === 'delta')).toBe(true);
        expect(result).toEqual({
            citedIds: [1],
            usage: { inputTokens: 100, cachedTokens: 40, outputTokens: 20 },
        });
    });

    it('calls the model with the configured settings', async () => {
        const openai = fakeOpenai([completed]);
        await run(new Answerer({ openai }).answer({ passages, history: [], question: 'q' }));
        const args = openai.responses.create.mock.calls[0][0];
        expect(args).toMatchObject({ model: 'gpt-6-luna', max_output_tokens: 400, stream: true });
        expect(typeof args.instructions).toBe('string');
        expect(args.input.at(-1)).toEqual({ role: 'user', content: 'q' });
    });

    it('rejects on an error event', async () => {
        const openai = fakeOpenai([delta('hi'), { type: 'error', message: 'boom' }]);
        await expect(run(new Answerer({ openai }).answer({ passages, history: [], question: 'q' }))).rejects.toThrow('boom');
    });

    it('rejects when the stream throws', async () => {
        const openai = fakeOpenai([delta('hi')], { throwAfter: new Error('network') });
        await expect(run(new Answerer({ openai }).answer({ passages, history: [], question: 'q' }))).rejects.toThrow('network');
    });

    it('records usage when the answer is cut off by the token limit', async () => {
        const incomplete = { type: 'response.incomplete', response: completed.response };
        const openai = fakeOpenai([delta('Long answer'), incomplete]);
        const { deltas, result } = await run(new Answerer({ openai }).answer({ passages, history: [], question: 'q' }));
        expect(deltas.map((d) => d.text).join('')).toBe('Long answer');
        expect(result).toEqual({ citedIds: [], usage: { inputTokens: 100, cachedTokens: 40, outputTokens: 20 } });
    });

    it('rejects when the stream ends without a final response', async () => {
        const openai = fakeOpenai([delta('hi')]);
        await expect(run(new Answerer({ openai }).answer({ passages, history: [], question: 'q' }))).rejects.toThrow(
            'stream ended without a final response'
        );
    });
});
