// ABOUTME: Model ids, prices, flag keys and token limits for "Ask the Archive". The only place they are written down.
// ABOUTME: Prices are dollars per 1M tokens, which is the same number as micro-dollars per token.

// The one switch for the feature: shows the header button and opens the endpoint. LaunchDarkly's
// browser SDK camel-cases keys, so the UI reads the same flag as ASK_CLIENT_FLAG.
export const ASK_FLAG_KEY = 'web-rag-chat';
export const ASK_CLIENT_FLAG = 'webRagChat';

// The answer model is chosen per request by the web-rag-chat-model flag. Every model the flag can
// serve needs an entry in ANSWER_MODEL_PRICES; an unpriced id falls back to DEFAULT_ANSWER_MODEL.
export const ANSWER_MODEL_FLAG_KEY = 'web-rag-chat-model';
export const DEFAULT_ANSWER_MODEL = 'gpt-6-luna';
export const ANSWER_MODEL_PRICES = {
    'gpt-6-luna': { input: 0.10, cachedInput: 0.01, output: 0.50 },
    'gpt-5.6-luna': { input: 0.20, cachedInput: 0.02, output: 1.20 },
};

export const EMBEDDING_MODEL = 'text-embedding-3-small';
export const EMBEDDING_DIMENSIONS = 1536;

export const EMBEDDING_PRICE = 0.02;

export const MAX_OUTPUT_TOKENS = 400;
export const WORST_CASE_INPUT_TOKENS = 8000;
