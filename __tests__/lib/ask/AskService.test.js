// ABOUTME: Tests for AskService with every collaborator faked: limits, retrieval, budget, streaming and settlement.
// ABOUTME: The fake ledger keeps reserved rows, so counts and spend reflect them as the real ledger does.
import AskService from '@/lib/ask/AskService';
import { MAX_OUTPUT_TOKENS, WORST_CASE_INPUT_TOKENS } from '@/lib/ask/config';
import { worstCaseMicroUsd, costMicroUsd } from '@/lib/ask/Budget';

const now = new Date('2026-11-28T15:30:00.000Z');
const worst = worstCaseMicroUsd();
const BIG_BUDGET = worst * 1000;

const post = (entryId) => ({ entryId, title: `Post ${entryId}`, datePosted: '2026-01-01 00:00:00.000000' });

function fakeLedger({ priorRows = 0, priorSpend = 0 } = {}) {
    const rows = [];
    for (let i = 0; i < priorRows; i++) rows.push({ visitorHash: 'v', settled: true, cost: 0 });
    return {
        rows,
        settleCalls: [],
        worstCaseMicroUsd: () => worst,
        async reserve({ visitorHash }) {
            rows.push({ visitorHash, settled: false, cost: worst });
            return rows.length - 1;
        },
        async settle(id, result) {
            this.settleCalls.push({ id, ...result });
            rows[id] = { ...rows[id], settled: true, ...result, cost: costMicroUsd(result) };
        },
        async visitorCounts(visitorHash) {
            const n = rows.filter(r => r.visitorHash === visitorHash).length;
            return { lastMinute: n, today: n };
        },
        async spend() {
            return {
                spentBeforeTodayMicroUsd: 0,
                spentTodayMicroUsd: priorSpend + rows.reduce((sum, r) => sum + r.cost, 0)
            };
        }
    };
}

function fakeAnswerer({ deltas = ['Hello ', 'world'], returns = { citedIds: [], usage: { inputTokens: 1000, cachedTokens: 0, outputTokens: 50 } }, throwAfter } = {}) {
    const answerer = {
        calls: [],
        async *answer(args) {
            answerer.calls.push(args);
            if (throwAfter === 0) throw new Error('openai 429');
            let n = 0;
            for (const text of deltas) {
                yield { type: 'delta', text };
                if (++n === throwAfter) throw new Error('boom');
            }
            return returns;
        }
    };
    return answerer;
}

function fakeRetriever({ posts = [post(1), post(2), post(3)], embeddingTokens = 12, failEmbed = false } = {}) {
    return {
        retrieveCalls: [],
        textOnlyCalls: [],
        async retrieve(args) {
            this.retrieveCalls.push(args);
            if (failEmbed) throw new Error('embedder down');
            return { passages: [{ entryId: 1, content: 'x' }], posts, embeddingTokens };
        },
        async retrieveTextOnly(args) {
            this.textOnlyCalls.push(args);
            return { passages: [{ entryId: 1, content: 'x' }], posts, embeddingTokens: 0 };
        }
    };
}

function service(overrides = {}) {
    const ledger = overrides.ledger ?? fakeLedger();
    const retriever = overrides.retriever ?? fakeRetriever();
    const answerer = overrides.answerer ?? fakeAnswerer();
    return {
        ledger, retriever, answerer,
        service: new AskService({ retriever, answerer, ledger, budgetMicroUsd: overrides.budget ?? BIG_BUDGET, now: () => now })
    };
}

async function collect(events) {
    const out = [];
    for await (const event of events) out.push(event);
    return out;
}

const ask = (s, extra = {}) => s.ask({ question: 'What about X?', history: [], visitorHash: 'v', ...extra });

describe('AskService', () => {
    it('refuses a visitor over the minute limit, settles refused-rate at no cost, and retrieves nothing', async () => {
        const { service: s, ledger, retriever } = service({ ledger: fakeLedger({ priorRows: 5 }) });

        const result = await ask(s);

        expect(result).toEqual({ status: 429, error: 'minute' });
        expect(ledger.settleCalls).toEqual([{ id: 5, outcome: 'refused-rate' }]);
        expect(ledger.rows[5].cost).toBe(0);
        expect(retriever.retrieveCalls).toEqual([]);
        expect(retriever.textOnlyCalls).toEqual([]);
    });

    it('does not count its own reservation against the visitor', async () => {
        const { service: s } = service({ ledger: fakeLedger({ priorRows: 4 }) });
        expect((await ask(s)).status).toBe(200);
    });

    it('streams deltas, then done with cited posts first and the rest after, and settles answered once', async () => {
        const answerer = fakeAnswerer({ returns: { citedIds: [3, 99], usage: { inputTokens: 6000, cachedTokens: 2000, outputTokens: 300 } } });
        const { service: s, ledger } = service({ answerer });

        const result = await ask(s);
        const events = await collect(result.events);

        expect(result.status).toBe(200);
        expect(events).toEqual([
            { type: 'delta', text: 'Hello ' },
            { type: 'delta', text: 'world' },
            { type: 'done', mode: 'answered', links: [post(3), post(1), post(2)] }
        ]);
        expect(ledger.settleCalls).toEqual([
            { id: 0, outcome: 'answered', inputTokens: 6000, cachedTokens: 2000, outputTokens: 300, embeddingTokens: 12 }
        ]);
    });

    it('caps links at five', async () => {
        const posts = [1, 2, 3, 4, 5].map(post);
        const answerer = fakeAnswerer({ returns: { citedIds: [5], usage: { inputTokens: 1, cachedTokens: 0, outputTokens: 1 } } });
        const { service: s } = service({ answerer, retriever: fakeRetriever({ posts }) });

        const events = await collect((await ask(s)).events);

        expect(events.at(-1).links.map(l => l.entryId)).toEqual([5, 1, 2, 3, 4]);
    });

    it('passes the last history question to the retriever as previousQuestion', async () => {
        const { service: s, retriever } = service();
        await ask(s, { history: [{ question: 'first', answer: 'a' }, { question: 'second', answer: 'b' }] });
        expect(retriever.retrieveCalls[0]).toEqual({ question: 'What about X?', previousQuestion: 'second' });
    });

    it('passes no previousQuestion without history', async () => {
        const { service: s, retriever } = service();
        await ask(s);
        expect(retriever.retrieveCalls[0].previousQuestion).toBeUndefined();
    });

    it('gives links only when the budget is used up, and records links-only with embedding tokens', async () => {
        const { service: s, answerer, ledger } = service({ budget: 0 });

        const result = await ask(s);
        const events = await collect(result.events);

        expect(answerer.calls).toEqual([]);
        expect(events).toEqual([{
            type: 'done', mode: 'links-only', links: [post(1), post(2), post(3)],
            message: "Today's answering budget is used up, so here are the posts that look closest:"
        }]);
        expect(ledger.settleCalls).toEqual([{ id: 0, outcome: 'links-only', embeddingTokens: 12 }]);
    });

    it('says not-found when retrieval returns no posts, without calling the answerer', async () => {
        const { service: s, answerer, ledger } = service({ retriever: fakeRetriever({ posts: [] }) });

        const events = await collect((await ask(s)).events);

        expect(answerer.calls).toEqual([]);
        expect(events).toEqual([{ type: 'done', mode: 'not-found', links: [], message: "I couldn't find anything I wrote about that." }]);
        expect(ledger.settleCalls).toEqual([{ id: 0, outcome: 'not-found', embeddingTokens: 12 }]);
    });

    it('falls back to text-only retrieval when the embedder fails', async () => {
        const { service: s, retriever, answerer, ledger } = service({ retriever: fakeRetriever({ failEmbed: true }) });

        const events = await collect((await ask(s)).events);

        expect(retriever.textOnlyCalls).toEqual([{ question: 'What about X?' }]);
        expect(answerer.calls).toEqual([]);
        expect(events).toEqual([{
            type: 'done', mode: 'links-only', links: [post(1), post(2), post(3)],
            message: "I can't write an answer right now, so here are the posts that look closest:"
        }]);
        expect(ledger.settleCalls).toEqual([{ id: 0, outcome: 'links-only', embeddingTokens: 0 }]);
    });

    it('degrades to links only when the answerer rejects before any delta, settling at worst-case cost', async () => {
        const { service: s, ledger } = service({ answerer: fakeAnswerer({ throwAfter: 0 }) });

        const events = await collect((await ask(s)).events);

        expect(events).toEqual([{
            type: 'done', mode: 'links-only', links: [post(1), post(2), post(3)],
            message: "I can't write an answer right now, so here are the posts that look closest:"
        }]);
        expect(ledger.settleCalls).toEqual([{
            id: 0, outcome: 'error', inputTokens: WORST_CASE_INPUT_TOKENS, outputTokens: MAX_OUTPUT_TOKENS, embeddingTokens: 12
        }]);
    });

    it('emits an error event when the answerer rejects after a delta, settling at worst-case cost', async () => {
        const { service: s, ledger } = service({ answerer: fakeAnswerer({ throwAfter: 1 }) });

        const events = await collect((await ask(s)).events);

        expect(events).toEqual([{ type: 'delta', text: 'Hello ' }, { type: 'error' }]);
        expect(ledger.settleCalls).toEqual([{
            id: 0, outcome: 'error', inputTokens: WORST_CASE_INPUT_TOKENS, outputTokens: MAX_OUTPUT_TOKENS, embeddingTokens: 12
        }]);
    });

    it('settles at worst-case cost, once, if the consumer stops early', async () => {
        const { service: s, ledger } = service();

        const { events } = await ask(s);
        for await (const event of events) {
            if (event.type === 'delta') break;
        }

        expect(ledger.settleCalls).toEqual([{
            id: 0, outcome: 'error', inputTokens: WORST_CASE_INPUT_TOKENS, outputTokens: MAX_OUTPUT_TOKENS, embeddingTokens: 12
        }]);
    });

    it('settles as an error and rethrows when retrieval fails entirely', async () => {
        const retriever = fakeRetriever();
        retriever.retrieve = async () => { throw new Error('embedder down'); };
        retriever.retrieveTextOnly = async () => { throw new Error('db down'); };
        const { service: s, ledger } = service({ retriever });

        await expect(ask(s)).rejects.toThrow('db down');
        expect(ledger.settleCalls).toEqual([{ id: 0, outcome: 'error' }]);
    });

    describe('concurrent requests', () => {
        it('each sees the other\'s reservation when checking the visitor limit', async () => {
            // Four prior requests: either alone would pass, but together they are over the minute limit.
            const { service: s, ledger } = service({ ledger: fakeLedger({ priorRows: 4 }) });

            const [a, b] = await Promise.all([ask(s), ask(s)]);

            expect(a).toEqual({ status: 429, error: 'minute' });
            expect(b).toEqual({ status: 429, error: 'minute' });
            expect(ledger.settleCalls.map(c => c.outcome)).toEqual(['refused-rate', 'refused-rate']);
        });

        it('each sees the other\'s reservation when checking the budget', async () => {
            // Allowance for today is 2.5 worst cases less one prior: room for one answer, not two.
            const daysLeft = 3;
            const budget = Math.floor(daysLeft * worst * 2.5);
            const { service: s, answerer } = service({ budget, ledger: fakeLedger({ priorSpend: worst }) });

            const [a, b] = await Promise.all([ask(s), ask(s)]);
            const events = await Promise.all([collect(a.events), collect(b.events)]);

            expect(answerer.calls).toEqual([]);
            expect(events.map(e => e[0].mode)).toEqual(['links-only', 'links-only']);
        });
    });
});
