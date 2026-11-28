// ABOUTME: Tests for the ask_requests ledger, run against the in-memory fake database.
// ABOUTME: Checks the bound parameters (UTC boundaries, environment filter) and the computed cost on insert.
import { Ledger } from '@/lib/ask/Ledger';
import { fakeDatabase } from '../publish/support/fakeDatabase';

const now = new Date('2026-11-28T15:30:45.000Z');

function setup(responses = []) {
    const fake = fakeDatabase({ responses });
    const database = { query: async (sql, params) => (await fake.pool.query(sql, params)).rows };
    return { fake, ledger: new Ledger({ database, environment: 'production' }) };
}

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

describe('Ledger.record', () => {
    it('inserts the row with the environment and the computed cost', async () => {
        const { fake, ledger } = setup();

        await ledger.record({
            visitorHash: 'abc',
            outcome: 'answered',
            inputTokens: 6000,
            cachedTokens: 2000,
            outputTokens: 300,
            embeddingTokens: 20
        });

        const { sql, params } = fake.statements[0];
        expect(sql).toMatch(/^INSERT INTO ask_requests/);
        expect(params).toEqual(['production', 'abc', 'answered', 6000, 2000, 300, 20, 571]);
    });

    it('records zero tokens and zero cost for a refusal', async () => {
        const { fake, ledger } = setup();
        await ledger.record({ visitorHash: 'abc', outcome: 'refused_minute' });
        expect(fake.statements[0].params).toEqual(['production', 'abc', 'refused_minute', 0, 0, 0, 0, 0]);
    });
});
