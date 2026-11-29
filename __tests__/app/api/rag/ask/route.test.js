/**
 * ABOUTME: Tests for POST /api/rag/ask: the web-rag-chat flag, BotID, origin check, validation, and NDJSON streaming.
 * ABOUTME: BotID, AskService and the database/OpenAI constructors are mocked; the stream and its settling run for real.
 *
 * @jest-environment node
 */

const mockAsk = jest.fn();
const mockServiceCtor = jest.fn();
const mockCheckBotId = jest.fn();
const mockIsFlagOn = jest.fn();
const mockFlagValue = jest.fn();
const GOOD_CONFIG = { 'launchdarkly.sdkKey': 'sdk-test-key', 'ask.monthlyBudgetUsd': '5', 'ask.visitorSalt': 'a-long-enough-salt-value', 'ask.openaiApiKey': 'key' };
const mockConfig = { ...GOOD_CONFIG };

jest.mock('@/lib/flags/serverFlags', () => ({
    isFlagOn: (...args) => mockIsFlagOn(...args),
    flagValue: (...args) => mockFlagValue(...args)
}));
jest.mock('botid/server', () => ({ checkBotId: (...args) => mockCheckBotId(...args) }));
jest.mock('@/lib/SiteConfig', () => jest.fn().mockImplementation(() => ({ getValue: (name) => mockConfig[name] })));
jest.mock('@/lib/ask/AskService', () => jest.fn().mockImplementation((options) => {
    mockServiceCtor(options);
    return { ask: mockAsk };
}));
jest.mock('@/lib/data/Database', () => ({ getInstance: () => ({ query: jest.fn() }) }));
jest.mock('@/lib/ask/Retriever', () => jest.fn());
jest.mock('@/lib/ask/Embedder', () => jest.fn());
jest.mock('@/lib/ask/Answerer', () => jest.fn());
jest.mock('@/lib/ask/Ledger', () => ({ Ledger: jest.fn() }));
jest.mock('openai', () => jest.fn());

import { POST, dynamic } from '@/app/api/rag/ask/route';
import Answerer from '@/lib/ask/Answerer';
import { Ledger } from '@/lib/ask/Ledger';

function request(body, headers = {}) {
    return new Request('https://raser.io/api/rag/ask', {
        method: 'POST',
        headers: { origin: 'https://raser.io', 'x-forwarded-for': '1.2.3.4', 'content-type': 'application/json', ...headers },
        body: typeof body === 'string' ? body : JSON.stringify(body)
    });
}

async function* events(list, { throwAfter, onReturn } = {}) {
    try {
        for (const event of list) yield event;
        if (throwAfter) throw new Error('settle failed');
    } finally {
        onReturn?.();
    }
}

const lines = (text) => text.split('\n').filter(Boolean).map((line) => JSON.parse(line));

describe('POST /api/rag/ask', () => {
    let consoleError;

    beforeEach(() => {
        jest.clearAllMocks();
        Object.assign(mockConfig, GOOD_CONFIG);
        mockCheckBotId.mockResolvedValue({ isBot: false });
        mockIsFlagOn.mockResolvedValue(true);
        mockFlagValue.mockImplementation(async (key, defaultValue) => defaultValue);
        consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => consoleError.mockRestore());

    test('is rendered per request', () => {
        expect(dynamic).toBe('force-dynamic');
    });

    test('answers 503 when the web-rag-chat flag is off', async () => {
        mockIsFlagOn.mockResolvedValue(false);
        const response = await POST(request({ question: 'hi' }));
        expect(response.status).toBe(503);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toEqual({ error: 'disabled' });
        expect(mockServiceCtor).not.toHaveBeenCalled();
        expect(mockCheckBotId).not.toHaveBeenCalled();
    });

    test('asks LaunchDarkly about web-rag-chat with the configured SDK key', async () => {
        mockAsk.mockResolvedValue({ status: 200, events: events([]) });
        await POST(request({ question: 'hi' }));
        expect(mockIsFlagOn).toHaveBeenCalledWith('web-rag-chat', { sdkKey: 'sdk-test-key' });
    });

    test('answers with the model web-rag-chat-model serves, priced for the ledger', async () => {
        mockFlagValue.mockResolvedValue('gpt-5.6-luna');
        mockAsk.mockResolvedValue({ status: 200, events: events([]) });
        await POST(request({ question: 'hi' }));
        expect(mockFlagValue).toHaveBeenCalledWith('web-rag-chat-model', 'gpt-6-luna', { sdkKey: 'sdk-test-key' });
        expect(Answerer).toHaveBeenCalledWith(expect.objectContaining({ model: 'gpt-5.6-luna' }));
        expect(Ledger).toHaveBeenCalledWith(expect.objectContaining({ prices: { input: 0.20, cachedInput: 0.02, output: 1.20 } }));
    });

    test('falls back to gpt-6-luna when web-rag-chat-model serves an unpriced model', async () => {
        mockFlagValue.mockResolvedValue('gpt-7-ultra');
        mockAsk.mockResolvedValue({ status: 200, events: events([]) });
        await POST(request({ question: 'hi' }));
        expect(Answerer).toHaveBeenCalledWith(expect.objectContaining({ model: 'gpt-6-luna' }));
        expect(Ledger).toHaveBeenCalledWith(expect.objectContaining({ prices: { input: 0.10, cachedInput: 0.01, output: 0.50 } }));
        expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('gpt-7-ultra'));
    });

    test('does not ask for the model when the request is refused', async () => {
        const response = await POST(request({ question: 'hi' }, { origin: 'https://evil.example' }));
        expect(response.status).toBe(403);
        expect(mockFlagValue).not.toHaveBeenCalled();
    });

    test.each([
        ['ask.visitorSalt', undefined, 'ask: ASK_VISITOR_SALT is not set'],
        ['ask.visitorSalt', '', 'ask: ASK_VISITOR_SALT is not set'],
        ['ask.visitorSalt', 'undefined', 'ask: ASK_VISITOR_SALT is not set'],
        ['ask.visitorSalt', 'short-salt', expect.stringContaining('ASK_VISITOR_SALT is too short')],
        ['ask.openaiApiKey', undefined, 'ask: OPENAI_API_KEY is not set'],
        ['ask.openaiApiKey', '', 'ask: OPENAI_API_KEY is not set'],
        ['ask.openaiApiKey', 'undefined', 'ask: OPENAI_API_KEY is not set'],
        ['ask.monthlyBudgetUsd', 'lots', expect.stringContaining('ASK_MONTHLY_BUDGET_USD')],
        ['ask.monthlyBudgetUsd', '-1', expect.stringContaining('ASK_MONTHLY_BUDGET_USD')],
        ['ask.monthlyBudgetUsd', 'Infinity', expect.stringContaining('ASK_MONTHLY_BUDGET_USD')],
    ])('misconfigured %s=%p is an uncached 503 and never builds the service', async (key, value, message) => {
        mockConfig[key] = value;
        const response = await POST(request({ question: 'hi' }));
        expect(response.status).toBe(503);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toEqual({ error: 'misconfigured' });
        expect(consoleError).toHaveBeenCalledWith(message);
        expect(mockServiceCtor).not.toHaveBeenCalled();
        expect(mockCheckBotId).not.toHaveBeenCalled();
    });

    test('disabled is reported before misconfiguration', async () => {
        mockIsFlagOn.mockResolvedValue(false);
        mockConfig['ask.visitorSalt'] = undefined;
        expect(await (await POST(request({ question: 'hi' }))).json()).toEqual({ error: 'disabled' });
    });

    test('an unset budget defaults to $5', async () => {
        mockAsk.mockResolvedValue({ status: 429, error: 'minute' });
        mockConfig['ask.monthlyBudgetUsd'] = undefined;
        await POST(request({ question: 'hi' }));
        expect(mockServiceCtor).toHaveBeenLastCalledWith(expect.objectContaining({ budgetMicroUsd: 5000000 }));
    });

    test('a bot gets 403 and no service is constructed', async () => {
        mockCheckBotId.mockResolvedValue({ isBot: true });
        const response = await POST(request({ question: 'hi' }));
        expect(response.status).toBe(403);
        expect(await response.json()).toEqual({ error: 'forbidden' });
        expect(mockServiceCtor).not.toHaveBeenCalled();
    });

    test('a cross-origin request gets 403', async () => {
        const response = await POST(request({ question: 'hi' }, { origin: 'https://evil.example' }));
        expect(response.status).toBe(403);
        expect(mockServiceCtor).not.toHaveBeenCalled();
    });

    test('a missing or malformed Origin gets 403', async () => {
        const missing = new Request('https://raser.io/api/rag/ask', { method: 'POST', body: JSON.stringify({ question: 'hi' }) });
        expect((await POST(missing)).status).toBe(403);
        expect((await POST(request({ question: 'hi' }, { origin: 'not a url' }))).status).toBe(403);
    });

    test('an invalid body gets 400', async () => {
        expect((await POST(request({ question: '   ' }))).status).toBe(400);
        expect((await POST(request('{not json'))).status).toBe(400);
        expect(mockServiceCtor).not.toHaveBeenCalled();
    });

    test('passes the validated question, history and a visitor hash to the service', async () => {
        mockAsk.mockResolvedValue({ status: 429, error: 'minute' });
        await POST(request({ question: '  hi ', history: [{ question: 'a', answer: 'b' }] }));
        expect(mockAsk).toHaveBeenCalledWith({
            question: 'hi',
            history: [{ question: 'a', answer: 'b' }],
            visitorHash: expect.stringMatching(/^[0-9a-f]{64}$/)
        });
    });

    test('derives the budget in micro-dollars, defaulting to $5', async () => {
        mockAsk.mockResolvedValue({ status: 429, error: 'minute' });
        mockConfig['ask.monthlyBudgetUsd'] = '2.5';
        await POST(request({ question: 'hi' }));
        expect(mockServiceCtor).toHaveBeenLastCalledWith(expect.objectContaining({ budgetMicroUsd: 2500000 }));
        mockConfig['ask.monthlyBudgetUsd'] = 'undefined';
        await POST(request({ question: 'hi' }));
        expect(mockServiceCtor).toHaveBeenLastCalledWith(expect.objectContaining({ budgetMicroUsd: 5000000 }));
    });

    test('a service 429 is a 429 JSON response', async () => {
        mockAsk.mockResolvedValue({ status: 429, error: 'day' });
        const response = await POST(request({ question: 'hi' }));
        expect(response.status).toBe(429);
        expect(await response.json()).toEqual({ error: 'day' });
    });

    test('an ask() rejection is an uncached 500', async () => {
        mockAsk.mockRejectedValue(new Error('db down'));
        const response = await POST(request({ question: 'hi' }));
        expect(response.status).toBe(500);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toEqual({ error: 'unavailable' });
        expect(consoleError).toHaveBeenCalled();
    });

    test('streams the service events as NDJSON', async () => {
        const list = [{ type: 'delta', text: 'Hel' }, { type: 'delta', text: 'lo' }, { type: 'done', mode: 'answered', links: [] }];
        mockAsk.mockResolvedValue({ status: 200, events: events(list) });
        const response = await POST(request({ question: 'hi' }));
        expect(response.status).toBe(200);
        expect(response.headers.get('content-type')).toBe('application/x-ndjson');
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(lines(await response.text())).toEqual(list);
    });

    test('an error while iterating becomes a final error line', async () => {
        mockAsk.mockResolvedValue({ status: 200, events: events([{ type: 'delta', text: 'a' }], { throwAfter: true }) });
        const response = await POST(request({ question: 'hi' }));
        expect(lines(await response.text())).toEqual([{ type: 'delta', text: 'a' }, { type: 'error' }]);
        expect(consoleError).toHaveBeenCalled();
    });

    test('cancelling the response closes the events generator so it can settle', async () => {
        const onReturn = jest.fn();
        mockAsk.mockResolvedValue({ status: 200, events: events([{ type: 'delta', text: 'a' }, { type: 'delta', text: 'b' }], { onReturn }) });
        const response = await POST(request({ question: 'hi' }));
        const reader = response.body.getReader();
        await reader.read();
        await reader.cancel();
        expect(onReturn).toHaveBeenCalled();
    });
});
