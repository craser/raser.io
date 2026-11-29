// ABOUTME: Tests for the cost, daily allowance and visitor-limit arithmetic behind "Ask the Archive".
// ABOUTME: Pure functions; dates are fixed UTC instants.
import { canAnswer, costMicroUsd, dailyAllowanceMicroUsd, visitorRefusal, worstCaseMicroUsd } from '@/lib/ask/Budget';

const BUDGET = 5_000_000;
const GPT_5_6_LUNA = { input: 0.20, cachedInput: 0.02, output: 1.20 };
const at = (iso) => new Date(iso);

describe('costMicroUsd', () => {
    it('prices uncached input, cached input, output and embeddings, rounded up', () => {
        expect(costMicroUsd({ inputTokens: 6000, cachedTokens: 2000, outputTokens: 300, embeddingTokens: 20 })).toBe(571);
    });

    it('never goes negative or NaN on odd counts', () => {
        expect(costMicroUsd({ inputTokens: 100, cachedTokens: 500 })).toBe(costMicroUsd({ cachedTokens: 500 }));
        expect(costMicroUsd({ inputTokens: 100, cachedTokens: 500 })).toBeGreaterThanOrEqual(0);
        expect(costMicroUsd({ inputTokens: null, cachedTokens: undefined, outputTokens: NaN, embeddingTokens: 'x' })).toBe(0);
    });

    it('is zero for no tokens', () => {
        expect(costMicroUsd({})).toBe(0);
    });

    it('rounds a fraction of a micro-dollar up', () => {
        expect(costMicroUsd({ embeddingTokens: 1 })).toBe(1);
    });
});

describe('costMicroUsd at another model\'s prices', () => {
    it('prices answer tokens at the given prices and embeddings at the embedding price', () => {
        // 4000 uncached * 0.20 + 2000 cached * 0.02 + 300 out * 1.20 + 20 embedding * 0.02 = 1200.4
        expect(costMicroUsd({ inputTokens: 6000, cachedTokens: 2000, outputTokens: 300, embeddingTokens: 20 }, GPT_5_6_LUNA)).toBe(1201);
    });
});

describe('worstCaseMicroUsd', () => {
    it('uses the given prices', () => {
        // 8000 in * 0.20 + 400 out * 1.20
        expect(worstCaseMicroUsd(GPT_5_6_LUNA)).toBe(2080);
    });

    it('is the cost of the largest allowed prompt and answer', () => {
        expect(worstCaseMicroUsd()).toBe(1000);
    });
});

describe('dailyAllowanceMicroUsd', () => {
    const allowance = (spentBeforeTodayMicroUsd, iso) =>
        dailyAllowanceMicroUsd({ budgetMicroUsd: BUDGET, spentBeforeTodayMicroUsd, now: at(iso) });

    it('spreads the budget over the 30 days left on Nov 1', () => {
        expect(allowance(0, '2026-11-01T00:00:00Z')).toBe(166666);
    });

    it('gives what is left on the last day of the month', () => {
        expect(allowance(4_000_000, '2026-11-30T23:59:59Z')).toBe(1_000_000);
    });

    it('divides by 1 on Dec 31', () => {
        expect(allowance(1_000_000, '2026-12-31T12:00:00Z')).toBe(4_000_000);
    });

    it('divides by 1 on Feb 28 2027', () => {
        expect(allowance(1_000_000, '2027-02-28T12:00:00Z')).toBe(4_000_000);
    });

    it('uses 29 days in a leap February', () => {
        expect(allowance(0, '2028-02-01T00:00:00Z')).toBe(Math.floor(BUDGET / 29));
    });

    it('is 0 when overspent', () => {
        expect(allowance(6_000_000, '2026-11-10T00:00:00Z')).toBe(0);
    });
});

describe('canAnswer', () => {
    const now = at('2026-11-30T10:00:00Z');
    const base = { budgetMicroUsd: BUDGET, spentBeforeTodayMicroUsd: 4_000_000, now };

    it('is true when spent today plus the worst case equals the allowance', () => {
        expect(canAnswer({ ...base, spentTodayMicroUsd: 999_000 })).toBe(true);
    });

    it('is false when it would exceed the allowance', () => {
        expect(canAnswer({ ...base, spentTodayMicroUsd: 999_001 })).toBe(false);
    });

    it('uses the worst case it is given', () => {
        expect(canAnswer({ ...base, spentTodayMicroUsd: 997_920, worstCaseMicroUsd: 2080 })).toBe(true);
        expect(canAnswer({ ...base, spentTodayMicroUsd: 997_921, worstCaseMicroUsd: 2080 })).toBe(false);
    });
});

describe('visitorRefusal', () => {
    it('refuses on the per-minute limit', () => {
        expect(visitorRefusal({ lastMinute: 5, today: 5 })).toBe('minute');
    });

    it('refuses on the per-day limit', () => {
        expect(visitorRefusal({ lastMinute: 0, today: 30 })).toBe('day');
    });

    it('allows a visitor under both limits', () => {
        expect(visitorRefusal({ lastMinute: 4, today: 29 })).toBeNull();
    });
});
