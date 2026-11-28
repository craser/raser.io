// ABOUTME: POST /api/rag/ask: "Ask the Archive". Checks the switch, origin and BotID, validates, then streams NDJSON events.
// ABOUTME: Always drains the service's events (which settles the spend ledger), and closes them if the client goes away.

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

function budgetMicroUsd(config) {
    const usd = Number(config.getValue('ask.monthlyBudgetUsd'));
    return Math.round((Number.isFinite(usd) && usd >= 0 ? usd : DEFAULT_BUDGET_USD) * 1_000_000);
}

function buildService(config) {
    const database = Database.getInstance();
    const openai = new OpenAI({ apiKey: config.getValue('ask.openaiApiKey') });
    return new AskService({
        retriever: new Retriever({ database, embedder: new Embedder({ openai }) }),
        answerer: new Answerer({ openai }),
        ledger: new Ledger({ database, environment: process.env.VERCEL_ENV ?? 'development' }),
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
    if (config.getValue('ask.enabled') !== 'true') return json(503, { error: 'disabled' });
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

    let result;
    try {
        result = await buildService(config).ask({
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
