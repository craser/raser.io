// ABOUTME: Tests for the ask_requests ledger, run against the in-memory fake database.
// ABOUTME: Checks the bound parameters (UTC boundaries, environment filter) and the computed cost on insert.
import { Ledger } from '@/lib/ask/Ledger';
import { worstCaseMicroUsd } from '@/lib/ask/Budget';
import { fakeDatabase } from '../publish/support/fakeDatabase';

const now = new Date('2026-11-28T15:30:45.000Z');

const GPT_5_6_LUNA = { input: 0.20, cachedInput: 0.02, output: 1.20 };

function setup(responses = [], { prices } = {}) {
    const fake = fakeDatabase({ responses });
    const database = { query: async (sql, params) => (await fake.pool.query(sql, params)).rows };
    return { fake, ledger: new Ledger({ database, environment: 'production', prices }) };
}

describe('Ledger prices', () => {
    it('reserves and settles at the answer model\'s prices', async () => {
        const { fake, ledger } = setup([{ match: /^INSERT INTO ask_requests/, rows: [{ id: 'row-1' }] }], { prices: GPT_5_6_LUNA });

        expect(ledger.worstCaseMicroUsd()).toBe(2080);
        await ledger.reserve({ visitorHash: 'abc' });
        await ledger.settle('row-1', { outcome: 'answered', inputTokens: 6000, cachedTokens: 2000, outputTokens: 300, embeddingTokens: 20 });

        expect(fake.statements[0].params).toEqual(['production', 'abc', 2080]);
        expect(fake.statements[1].params.at(-1)).toBe(1201);
    });

    it('defaults to gpt-6-luna prices', () => {
        expect(setup().ledger.worstCaseMicroUsd()).toBe(1000);
    });
});

describe('Ledger.spend', () => {
    it('sums over the month so far and today, with no environment filter, using UTC boundaries', async () => {
        const { fake, ledger } = setup([{ match: /FROM ask_requests/, rows: [{ before_today: '1234', today: '56' }] }]);

        const spend = await ledger.spend(now);

        expect(spend).toEqual({ spentBeforeTodayMicroUsd: 1234, spentTodayMicroUsd: 56 });
        const { sql, params } = fake.statements[0];
        expect(sql).not.toMatch(/environment/);
        expect(params).toEqual([new Date('2026-11-01T00:00:00.000Z'), new Date('2026-11-28T00:00:00.000Z')]);
    });

    it('treats null sums as zero', async () => {
        const { ledger } = setup([{ match: /FROM ask_requests/, rows: [{ before_today: null, today: null }] }]);
        expect(await ledger.spend(now)).toEqual({ spentBeforeTodayMicroUsd: 0, spentTodayMicroUsd: 0 });
    });
});

describe('Ledger.visitorCounts', () => {
    it('counts the visitor in this environment over the last minute and the UTC day', async () => {
        const { fake, ledger } = setup([{ match: /FROM ask_requests/, rows: [{ last_minute: '2', today: '7' }] }]);

        expect(await ledger.visitorCounts('abc', now)).toEqual({ lastMinute: 2, today: 7 });
        const { sql, params } = fake.statements[0];
        expect(sql).toMatch(/visitor_hash = \$1 AND environment = \$2/);
        expect(params).toEqual([
            'abc',
            'production',
            new Date('2026-11-28T15:29:45.000Z'),
            new Date('2026-11-28T00:00:00.000Z')
        ]);
    });

    it('returns zeros when there are no rows', async () => {
        const { ledger } = setup([{ match: /FROM ask_requests/, rows: [] }]);
        expect(await ledger.visitorCounts('abc', now)).toEqual({ lastMinute: 0, today: 0 });
    });
});

describe('Ledger.reserve', () => {
    it('inserts a pending row at the worst-case cost and returns its id', async () => {
        const { fake, ledger } = setup([{ match: /^INSERT INTO ask_requests/, rows: [{ id: 'row-1' }] }]);

        expect(await ledger.reserve({ visitorHash: 'abc' })).toBe('row-1');

        const { sql, params } = fake.statements[0];
        expect(sql).toMatch(/^INSERT INTO ask_requests/);
        expect(sql).toMatch(/'pending'/);
        expect(sql).toMatch(/RETURNING id/);
        expect(params).toEqual(['production', 'abc', worstCaseMicroUsd()]);
    });
});

describe('Ledger.settle', () => {
    it('updates the row with the outcome, tokens and computed cost', async () => {
        const { fake, ledger } = setup();

        await ledger.settle('row-1', {
            outcome: 'answered',
            inputTokens: 6000,
            cachedTokens: 2000,
            outputTokens: 300,
            embeddingTokens: 20
        });

        const { sql, params } = fake.statements[0];
        expect(sql).toMatch(/^UPDATE ask_requests/);
        expect(sql).toMatch(/WHERE id = \$1/);
        expect(params).toEqual(['row-1', 'answered', 6000, 2000, 300, 20, 571]);
    });

    it('settles a refusal at zero tokens and zero cost', async () => {
        const { fake, ledger } = setup();
        await ledger.settle('row-1', { outcome: 'refused-rate' });
        expect(fake.statements[0].params).toEqual(['row-1', 'refused-rate', 0, 0, 0, 0, 0]);
    });
});
