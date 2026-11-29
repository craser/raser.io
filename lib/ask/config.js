// ABOUTME: Model ids, prices and token limits for "Ask the Archive". The only place they are written down.
// ABOUTME: Prices are dollars per 1M tokens, which is the same number as micro-dollars per token.

// The one switch for the feature: shows the header button and opens the endpoint. LaunchDarkly's
// browser SDK camel-cases keys, so the UI reads the same flag as ASK_CLIENT_FLAG.
export const ASK_FLAG_KEY = 'web-rag-chat';
export const ASK_CLIENT_FLAG = 'webRagChat';

export const ANSWER_MODEL = 'gpt-6-luna';
export const EMBEDDING_MODEL = 'text-embedding-3-small';
export const EMBEDDING_DIMENSIONS = 1536;

export const PRICES_MICRO_USD_PER_TOKEN = {
    input: 0.10,
    cachedInput: 0.01,
    output: 0.50,
    embedding: 0.02,
};

export const MAX_OUTPUT_TOKENS = 400;
export const WORST_CASE_INPUT_TOKENS = 8000;
