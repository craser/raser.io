// ABOUTME: The ask_requests ledger: what has been spent this month and how often a visitor has asked.
// ABOUTME: Spend is summed over every environment; visitor counts are per environment. Times are bound UTC parameters.
import { costMicroUsd, dayStartUtc, monthStartUtc, worstCaseMicroUsd } from '@/lib/ask/Budget';

export class Ledger {
    /**
     * @param database a Database-shaped object: query(sql, params) resolves to the rows
     * @param environment {string} the environment name stored with, and used to filter, visitor rows
     * @param prices {{input: number, cachedInput: number, output: number}} the answer model's prices; gpt-6-luna's if omitted
     */
    constructor({ database, environment, prices }) {
        this.database = database;
        this.environment = environment;
        this.prices = prices;
    }

    /** What reserve() holds for one request at this ledger's prices. */
    worstCaseMicroUsd() {
        return worstCaseMicroUsd(this.prices);
    }

    async spend(now) {
        const dayStart = dayStartUtc(now);
        const rows = await this.database.query(
            `SELECT
                COALESCE(SUM(cost_micro_usd) FILTER (WHERE created_at < $2), 0) AS before_today,
                COALESCE(SUM(cost_micro_usd) FILTER (WHERE created_at >= $2), 0) AS today
             FROM ask_requests
             WHERE created_at >= $1`,
            [monthStartUtc(now), dayStart]
        );
        const row = rows[0] ?? {};
        return {
            spentBeforeTodayMicroUsd: Number(row.before_today ?? 0),
            spentTodayMicroUsd: Number(row.today ?? 0)
        };
    }

    async visitorCounts(visitorHash, now) {
        const rows = await this.database.query(
            `SELECT
                COUNT(*) FILTER (WHERE created_at >= $3) AS last_minute,
                COUNT(*) AS today
             FROM ask_requests
             WHERE visitor_hash = $1 AND environment = $2 AND created_at >= $4`,
            [visitorHash, this.environment, new Date(now.getTime() - 60_000), dayStartUtc(now)]
        );
        const row = rows[0] ?? {};
        return { lastMinute: Number(row.last_minute ?? 0), today: Number(row.today ?? 0) };
    }

    /**
     * Writes the request's row up front at the worst-case cost, so concurrent requests see it when they
     * check their limits and the budget. The caller must settle it exactly once.
     *
     * @returns {Promise<string>} the row id
     */
    async reserve({ visitorHash }) {
        const rows = await this.database.query(
            `INSERT INTO ask_requests (environment, visitor_hash, outcome, cost_micro_usd)
             VALUES ($1, $2, 'pending', $3)
             RETURNING id`,
            [this.environment, visitorHash, this.worstCaseMicroUsd()]
        );
        return rows[0].id;
    }

    async settle(id, { outcome, inputTokens = 0, cachedTokens = 0, outputTokens = 0, embeddingTokens = 0 }) {
        const cost = costMicroUsd({ inputTokens, cachedTokens, outputTokens, embeddingTokens }, this.prices);
        await this.database.query(
            `UPDATE ask_requests
             SET outcome = $2, input_tokens = $3, cached_tokens = $4, output_tokens = $5,
                 embedding_tokens = $6, cost_micro_usd = $7
             WHERE id = $1`,
            [id, outcome, inputTokens, cachedTokens, outputTokens, embeddingTokens, cost]
        );
    }
}
