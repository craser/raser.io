// ABOUTME: Orchestrates one "Ask the Archive" question: visitor limits, retrieval, the spending cap, the answer.
// ABOUTME: A worst-case ledger row is reserved first and settled exactly once, so concurrent requests cannot overspend.
import { MAX_OUTPUT_TOKENS, WORST_CASE_INPUT_TOKENS } from '@/lib/ask/config';
import { canAnswer, visitorRefusal } from '@/lib/ask/Budget';

const MAX_LINKS = 5;
const NOT_FOUND_MESSAGE = "I couldn't find anything I wrote about that.";
const BUDGET_MESSAGE = "Today's answering budget is used up, so here are the posts that look closest:";
const UNAVAILABLE_MESSAGE = "I can't write an answer right now, so here are the posts that look closest:";

const WORST_CASE_USAGE = { inputTokens: WORST_CASE_INPUT_TOKENS, outputTokens: MAX_OUTPUT_TOKENS };

async function* single(event) {
    yield event;
}

export default class AskService {
    #retriever;
    #answerer;
    #ledger;
    #budgetMicroUsd;
    #now;

    constructor({ retriever, answerer, ledger, budgetMicroUsd, now = () => new Date() }) {
        this.#retriever = retriever;
        this.#answerer = answerer;
        this.#ledger = ledger;
        this.#budgetMicroUsd = budgetMicroUsd;
        this.#now = now;
    }

    /**
     * @returns {Promise<{status: 429, error: 'minute'|'day'} | {status: 200, events: AsyncIterable}>}
     */
    async ask({ question, history = [], visitorHash }) {
        const now = this.#now();
        const id = await this.#ledger.reserve({ visitorHash });
        let settled = false;
        const settle = async (result) => {
            if (settled) return;
            settled = true;
            await this.#ledger.settle(id, result);
        };

        try {
            // The counts include this request's own reserved row.
            const counts = await this.#ledger.visitorCounts(visitorHash, now);
            const refusal = visitorRefusal({ lastMinute: counts.lastMinute - 1, today: counts.today - 1 });
            if (refusal) {
                await settle({ outcome: 'refused-rate' });
                return { status: 429, error: refusal };
            }

            let retrieved;
            let degraded = false;
            try {
                retrieved = await this.#retriever.retrieve({ question, previousQuestion: history.at(-1)?.question });
            } catch {
                degraded = true;
                retrieved = await this.#retriever.retrieveTextOnly({ question });
            }
            const { passages, posts, embeddingTokens } = retrieved;

            if (posts.length === 0) {
                await settle({ outcome: 'not-found', embeddingTokens });
                return this.#respond(single({ type: 'done', mode: 'not-found', links: [], message: NOT_FOUND_MESSAGE }));
            }

            const linksOnly = async (message) => {
                await settle({ outcome: 'links-only', embeddingTokens });
                return this.#respond(single({ type: 'done', mode: 'links-only', links: posts.slice(0, MAX_LINKS), message }));
            };

            if (degraded) {
                return await linksOnly(UNAVAILABLE_MESSAGE);
            }

            // The spend includes this request's own reservation, made at the ledger's worst case.
            const spend = await this.#ledger.spend(now);
            const worstCase = this.#ledger.worstCaseMicroUsd();
            const affordable = canAnswer({
                budgetMicroUsd: this.#budgetMicroUsd,
                spentBeforeTodayMicroUsd: spend.spentBeforeTodayMicroUsd,
                spentTodayMicroUsd: spend.spentTodayMicroUsd - worstCase,
                now,
                worstCaseMicroUsd: worstCase
            });
            if (!affordable) {
                return await linksOnly(BUDGET_MESSAGE);
            }

            return this.#respond(this.#answer({ question, history, passages, posts, embeddingTokens, settle }));
        } catch (error) {
            // Nothing has been streamed yet, so only retrieval's embedding may have been billed.
            await settle({ outcome: 'error' }).catch(() => {});
            throw error;
        }
    }

    #respond(events) {
        return { status: 200, events };
    }

    async *#answer({ question, history, passages, posts, embeddingTokens, settle }) {
        // Until the answer completes, assume the worst: if the consumer stops early the reservation stands as an error.
        let result = { outcome: 'error', ...WORST_CASE_USAGE, embeddingTokens };
        const gen = this.#answerer.answer({ passages, history, question });
        let started = false;
        try {
            for (;;) {
                let step;
                try {
                    step = await gen.next();
                } catch {
                    await settle(result);
                    if (started) {
                        yield { type: 'error' };
                    } else {
                        yield { type: 'done', mode: 'links-only', links: posts.slice(0, MAX_LINKS), message: UNAVAILABLE_MESSAGE };
                    }
                    return;
                }
                if (step.done) {
                    const { citedIds, usage } = step.value;
                    result = { outcome: 'answered', ...usage, embeddingTokens };
                    await settle(result);
                    yield { type: 'done', mode: 'answered', links: this.#links(posts, citedIds) };
                    return;
                }
                started = true;
                yield step.value;
            }
        } finally {
            await settle(result);
            await gen.return?.().catch(() => {});
        }
    }

    #links(posts, citedIds) {
        const byId = new Map(posts.map(post => [post.entryId, post]));
        const cited = [];
        for (const id of citedIds) {
            if (byId.has(id) && !cited.includes(byId.get(id))) cited.push(byId.get(id));
        }
        const rest = posts.filter(post => !cited.includes(post));
        return [...cited, ...rest].slice(0, MAX_LINKS);
    }
}
