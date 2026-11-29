// ABOUTME: Turns the model id served by the web-rag-chat-model flag into a model the budget can price.
// ABOUTME: An id with no price entry falls back to the default model, so spend is never computed at the wrong prices.
import { ANSWER_MODEL_FLAG_KEY, ANSWER_MODEL_PRICES, DEFAULT_ANSWER_MODEL } from '@/lib/ask/config';

/**
 * @param id {*} the flag's value
 * @returns {{id: string, prices: {input: number, cachedInput: number, output: number}}}
 */
export function resolveAnswerModel(id) {
    if (typeof id === 'string' && Object.hasOwn(ANSWER_MODEL_PRICES, id)) {
        return { id, prices: ANSWER_MODEL_PRICES[id] };
    }
    console.error(`ask: ${ANSWER_MODEL_FLAG_KEY} served ${JSON.stringify(id)}, which has no price in ANSWER_MODEL_PRICES; using ${DEFAULT_ANSWER_MODEL}`);
    return { id: DEFAULT_ANSWER_MODEL, prices: ANSWER_MODEL_PRICES[DEFAULT_ANSWER_MODEL] };
}
