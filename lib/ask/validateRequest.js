// ABOUTME: Validates the untrusted JSON body of POST /api/rag/ask: a question plus up to two earlier exchanges.
// ABOUTME: Strict by design: wrong types and over-length values are rejected, never coerced or truncated.

export const MAX_QUESTION_CHARS = 500;
export const MAX_ANSWER_CHARS = 2000;
export const MAX_HISTORY_ITEMS = 2;

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * @param body {unknown}
 * @returns {{ok: true, question: string, history: Array<{question: string, answer: string}>} | {ok: false, error: string}}
 */
export function validateRequest(body) {
    if (!isObject(body)) return { ok: false, error: 'invalid-body' };

    if (typeof body.question !== 'string') return { ok: false, error: 'invalid-question' };
    const question = body.question.trim();
    if (question.length < 1 || question.length > MAX_QUESTION_CHARS) return { ok: false, error: 'invalid-question' };

    const rawHistory = body.history ?? [];
    if (!Array.isArray(rawHistory) || rawHistory.length > MAX_HISTORY_ITEMS) return { ok: false, error: 'invalid-history' };

    const history = [];
    for (const item of rawHistory) {
        if (!isObject(item) || typeof item.question !== 'string' || typeof item.answer !== 'string'
            || item.question.length > MAX_QUESTION_CHARS || item.answer.length > MAX_ANSWER_CHARS) {
            return { ok: false, error: 'invalid-history' };
        }
        history.push({ question: item.question, answer: item.answer });
    }

    return { ok: true, question, history };
}
