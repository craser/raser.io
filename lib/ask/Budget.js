// ABOUTME: Cost and budget arithmetic for "Ask the Archive": what a request costs and what may still be spent today.
// ABOUTME: Every date calculation is in UTC; the remaining monthly budget is spread evenly over the remaining days.
import {
    MAX_OUTPUT_TOKENS,
    PRICES_MICRO_USD_PER_TOKEN as PRICES,
    WORST_CASE_INPUT_TOKENS
} from '@/lib/ask/config';

export const VISITOR_LIMIT_PER_MINUTE = 5;
export const VISITOR_LIMIT_PER_DAY = 30;

/**
 * @returns {number} the cost in whole micro-dollars, rounded up
 */
export function costMicroUsd({ inputTokens = 0, cachedTokens = 0, outputTokens = 0, embeddingTokens = 0 }) {
    const input = Number(inputTokens) || 0;
    const cached = Number(cachedTokens) || 0;
    const output = Number(outputTokens) || 0;
    const embedding = Number(embeddingTokens) || 0;
    const uncached = Math.max(0, input - cached);
    const cost = uncached * PRICES.input
        + cached * PRICES.cachedInput
        + output * PRICES.output
        + embedding * PRICES.embedding;
    // Round off float noise before the ceiling, so an exact total is not bumped up by one.
    // Invariant: prices have at most 2 decimals and token counts are integers, so noise is far below 1e-6.
    return Math.ceil(Number(cost.toFixed(6)));
}

export function worstCaseMicroUsd() {
    return costMicroUsd({ inputTokens: WORST_CASE_INPUT_TOKENS, outputTokens: MAX_OUTPUT_TOKENS });
}

export function dayStartUtc(now) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function monthStartUtc(now) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export function dailyAllowanceMicroUsd({ budgetMicroUsd, spentBeforeTodayMicroUsd, now }) {
    const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
    const daysLeft = daysInMonth - now.getUTCDate() + 1;
    const allowance = Math.floor((budgetMicroUsd - spentBeforeTodayMicroUsd) / daysLeft);
    return Math.max(0, allowance);
}

export function canAnswer({ budgetMicroUsd, spentBeforeTodayMicroUsd, spentTodayMicroUsd, now }) {
    const allowance = dailyAllowanceMicroUsd({ budgetMicroUsd, spentBeforeTodayMicroUsd, now });
    return spentTodayMicroUsd + worstCaseMicroUsd() <= allowance;
}

/**
 * @param counts {{lastMinute: number, today: number}} requests so far, refused ones included
 * @returns {null|'minute'|'day'}
 */
export function visitorRefusal({ lastMinute, today }) {
    if (lastMinute >= VISITOR_LIMIT_PER_MINUTE) return 'minute';
    if (today >= VISITOR_LIMIT_PER_DAY) return 'day';
    return null;
}
