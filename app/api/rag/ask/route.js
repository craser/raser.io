// ABOUTME: POST /api/rag/ask: "Ask the Archive". Checks the web-rag-chat flag, origin and BotID, validates, picks the
// ABOUTME: model from web-rag-chat-model, then streams NDJSON events. Always drains the service's events (which settles
// ABOUTME: the spend ledger), and closes them if the client goes away.

import OpenAI from 'openai';
import { checkBotId } from 'botid/server';
import SiteConfig from '@/lib/SiteConfig';
import Database from '@/lib/data/Database';
import AskService from '@/lib/ask/AskService';
import Retriever from '@/lib/ask/Retriever';
import Embedder from '@/lib/ask/Embedder';
import Answerer from '@/lib/ask/Answerer';
import { Ledger } from '@/lib/ask/Ledger';
import { validateRequest } from '@/lib/ask/validateRequest';
import { visitorHash } from '@/lib/ask/visitor';
import { ANSWER_MODEL_FLAG_KEY, ASK_FLAG_KEY, DEFAULT_ANSWER_MODEL } from '@/lib/ask/config';
import { resolveAnswerModel } from '@/lib/ask/answerModel';
import { flagValue, isFlagOn } from '@/lib/flags/serverFlags';

const DEFAULT_BUDGET_USD = 5;

// Never prerender; and nothing below touches the database or OpenAI until a request arrives.
export const dynamic = 'force-dynamic';

function json(status, body) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
    });
}

function sameOrigin(request) {
    const origin = request.headers.get('origin');
    if (!origin) return false;
    try {
        const host = request.headers.get('host') ?? new URL(request.url).host;
        return new URL(origin).host === host;
    } catch {
        return false;
    }
}

const MIN_SALT_LENGTH = 16;

// SiteConfig renders an unset environment variable as the string "undefined".
const isMissing = (value) => value === undefined || value === null || value === '' || value === 'undefined';

/**
 * @returns {string|null} what is wrong with the configuration, or null if the endpoint can serve
 */
function configurationProblem(config) {
    const salt = config.getValue('ask.visitorSalt');
    if (isMissing(salt)) return 'ask: ASK_VISITOR_SALT is not set';
    if (salt.length < MIN_SALT_LENGTH) return `ask: ASK_VISITOR_SALT is too short (minimum ${MIN_SALT_LENGTH} characters)`;
    if (isMissing(config.getValue('ask.openaiApiKey'))) return 'ask: OPENAI_API_KEY is not set';
    const budget = config.getValue('ask.monthlyBudgetUsd');
    if (!isMissing(budget) && !(String(budget).trim() !== '' && Number.isFinite(Number(budget)) && Number(budget) >= 0)) {
        return 'ask: ASK_MONTHLY_BUDGET_USD is not a number of dollars';
    }
    return null;
}

function budgetMicroUsd(config) {
    const budget = config.getValue('ask.monthlyBudgetUsd');
    return Math.round((isMissing(budget) ? DEFAULT_BUDGET_USD : Number(budget)) * 1_000_000);
}

/**
 * @param model {{id: string, prices: object}} the answer model, from resolveAnswerModel
 */
function buildService(config, model) {
    const database = Database.getInstance();
    const openai = new OpenAI({ apiKey: config.getValue('ask.openaiApiKey') });
    return new AskService({
        retriever: new Retriever({ database, embedder: new Embedder({ openai }) }),
        answerer: new Answerer({ openai, model: model.id }),
        ledger: new Ledger({ database, environment: process.env.VERCEL_ENV ?? 'development', prices: model.prices }),
        budgetMicroUsd: budgetMicroUsd(config)
    });
}

function ndjsonStream(events) {
    const encoder = new TextEncoder();
    const iterator = events[Symbol.asyncIterator]();
    const line = (event) => encoder.encode(`${JSON.stringify(event)}\n`);
    return new ReadableStream({
        async pull(controller) {
            try {
                const step = await iterator.next();
                if (step.done) {
                    controller.close();
                } else {
                    controller.enqueue(line(step.value));
                }
            } catch (error) {
                console.error('Error while streaming an Ask the Archive answer:', error);
                controller.enqueue(line({ type: 'error' }));
                controller.close();
            }
        },
        async cancel() {
            // Closing the generator runs its finally, which settles the ledger row.
            try {
                await iterator.return?.();
            } catch (error) {
                console.error('Error while closing an Ask the Archive answer:', error);
            }
        }
    });
}

export async function POST(request) {
    const config = new SiteConfig();
    const sdkKey = config.getValue('launchdarkly.sdkKey');
    if (!(await isFlagOn(ASK_FLAG_KEY, { sdkKey }))) {
        return json(503, { error: 'disabled' });
    }
    const problem = configurationProblem(config);
    if (problem) {
        console.error(problem);
        return json(503, { error: 'misconfigured' });
    }
    if (!sameOrigin(request)) return json(403, { error: 'forbidden' });

    const verification = await checkBotId();
    if (verification.isBot) return json(403, { error: 'forbidden' });

    let body;
    try {
        body = await request.json();
    } catch {
        return json(400, { error: 'invalid-body' });
    }
    const validated = validateRequest(body);
    if (!validated.ok) return json(400, { error: validated.error });

    const model = resolveAnswerModel(await flagValue(ANSWER_MODEL_FLAG_KEY, DEFAULT_ANSWER_MODEL, { sdkKey }));

    let result;
    try {
        result = await buildService(config, model).ask({
            question: validated.question,
            history: validated.history,
            visitorHash: visitorHash(request.headers, config.getValue('ask.visitorSalt'))
        });
    } catch (error) {
        console.error('Error starting an Ask the Archive answer:', error);
        return json(500, { error: 'unavailable' });
    }

    if (result.status !== 200) return json(result.status, { error: result.error });

    return new Response(ndjsonStream(result.events), {
        status: 200,
        headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' }
    });
}
