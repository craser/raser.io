// ABOUTME: Browser client for POST /api/rag/ask: sends a question and yields the streamed NDJSON events.
// ABOUTME: A non-200 response becomes one { type: 'refused', status, error } event; aborting ends the stream quietly.

import SiteConfig from '@/lib/SiteConfig';

function isAbort(error) {
    return error?.name === 'AbortError';
}

/**
 * @param {{ question: string, history?: {question: string, answer: string}[], signal?: AbortSignal }} request
 * @returns {AsyncGenerator<object>} delta / done / error events from the server, or a single refused event
 */
export async function* ask({ question, history = [], signal }) {
    let response;
    try {
        response = await fetch(new SiteConfig().getValue('ask.endpoints.ask'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ question, history }),
            signal
        });
    } catch (error) {
        if (isAbort(error) || signal?.aborted) return;
        throw error;
    }

    if (response.status !== 200) {
        let error;
        try {
            error = (await response.json())?.error;
        } catch {
            error = undefined;
        }
        yield { type: 'refused', status: response.status, error };
        return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffered = '';
    try {
        while (!signal?.aborted) {
            const { done, value } = await reader.read();
            if (done) break;
            buffered += decoder.decode(value, { stream: true });
            const lines = buffered.split('\n');
            buffered = lines.pop(); // the last piece may be a partial line
            for (const line of lines) {
                if (signal?.aborted) return;
                if (line.trim()) yield JSON.parse(line);
            }
        }
        if (!signal?.aborted && buffered.trim()) yield JSON.parse(buffered);
    } catch (error) {
        if (isAbort(error) || signal?.aborted) return;
        throw error;
    } finally {
        try {
            await reader.cancel();
        } catch {
            // already closed
        }
    }
}
