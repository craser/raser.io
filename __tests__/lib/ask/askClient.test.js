/** @jest-environment node */
// ABOUTME: Tests the Ask the Archive browser client: NDJSON parsing across chunk boundaries, refusals and abort.
// ABOUTME: fetch is faked; no network is touched.

import { ask } from '@/lib/ask/askClient';

const encoder = new TextEncoder();

function streamingResponse(chunks, { status = 200 } = {}) {
    let i = 0;
    const cancel = jest.fn();
    return {
        status,
        body: {
            getReader: () => ({
                read: async () => (i < chunks.length
                    ? { done: false, value: encoder.encode(chunks[i++]) }
                    : { done: true }),
                cancel,
            }),
        },
        cancel,
    };
}

async function collect(generator) {
    const events = [];
    for await (const event of generator) events.push(event);
    return events;
}

describe('askClient', () => {
    beforeEach(() => {
        global.fetch = jest.fn();
    });

    it('posts the question and history as JSON to the configured endpoint', async () => {
        fetch.mockResolvedValue(streamingResponse([]));
        const history = [{ question: 'a', answer: 'b' }];
        await collect(ask({ question: 'hello', history }));
        const [url, options] = fetch.mock.calls[0];
        expect(url).toBe('/api/rag/ask');
        expect(options.method).toBe('POST');
        expect(JSON.parse(options.body)).toEqual({ question: 'hello', history });
    });

    it('yields whole events when a line is split across chunks', async () => {
        const first = JSON.stringify({ type: 'delta', text: 'Hel' });
        const second = JSON.stringify({ type: 'delta', text: 'lo' });
        const done = JSON.stringify({ type: 'done', mode: 'answered', links: [] });
        const body = `${first}\n${second}\n${done}\n`;
        const cut = first.length + 5; // mid-way through the second line
        fetch.mockResolvedValue(streamingResponse([body.slice(0, cut), body.slice(cut, cut + 3), body.slice(cut + 3)]));

        const events = await collect(ask({ question: 'q' }));

        expect(events).toEqual([
            { type: 'delta', text: 'Hel' },
            { type: 'delta', text: 'lo' },
            { type: 'done', mode: 'answered', links: [] },
        ]);
    });

    it('yields a final line that has no trailing newline', async () => {
        fetch.mockResolvedValue(streamingResponse(['{"type":"delta","text":"x"}']));
        expect(await collect(ask({ question: 'q' }))).toEqual([{ type: 'delta', text: 'x' }]);
    });

    it('turns a 429 into a single refused event', async () => {
        fetch.mockResolvedValue({ status: 429, json: async () => ({ error: 'minute' }) });
        expect(await collect(ask({ question: 'q' }))).toEqual([{ type: 'refused', status: 429, error: 'minute' }]);
    });

    it('still reports a refusal when the body is not JSON', async () => {
        fetch.mockResolvedValue({ status: 500, json: async () => { throw new Error('nope'); } });
        expect(await collect(ask({ question: 'q' }))).toEqual([{ type: 'refused', status: 500, error: undefined }]);
    });

    it('stops yielding once aborted, and cancels the body', async () => {
        const lines = ['{"type":"delta","text":"a"}\n', '{"type":"delta","text":"b"}\n'];
        const response = streamingResponse(lines);
        fetch.mockResolvedValue(response);
        const controller = new AbortController();

        const events = [];
        for await (const event of ask({ question: 'q', signal: controller.signal })) {
            events.push(event);
            controller.abort();
        }

        expect(events).toEqual([{ type: 'delta', text: 'a' }]);
        expect(response.cancel).toHaveBeenCalled();
    });

    it('ends quietly when fetch rejects because of an abort', async () => {
        fetch.mockRejectedValue(Object.assign(new Error('aborted'), { name: 'AbortError' }));
        expect(await collect(ask({ question: 'q' }))).toEqual([]);
    });

    it('lets other network failures through', async () => {
        fetch.mockRejectedValue(new TypeError('Failed to fetch'));
        await expect(collect(ask({ question: 'q' }))).rejects.toThrow('Failed to fetch');
    });
});
