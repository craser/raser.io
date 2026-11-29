/**
 * ABOUTME: Tests for server-side flag evaluation: on only when LaunchDarkly says so, off on any failure.
 * ABOUTME: The LaunchDarkly client is a fake passed in through initClient; nothing connects to LaunchDarkly.
 *
 * @jest-environment node
 */

jest.mock('@launchdarkly/node-server-sdk', () => ({ init: jest.fn() }));

import { isFlagOn, resetServerFlagsForTests } from '@/lib/flags/serverFlags';
import { FLAG_CONTEXT } from '@/lib/flags/flagContext';

function fakeClient({ value = true, initError = null, evalError = null } = {}) {
    return {
        waitForInitialization: jest.fn(() => (initError ? Promise.reject(initError) : Promise.resolve())),
        boolVariation: jest.fn(() => (evalError ? Promise.reject(evalError) : Promise.resolve(value)))
    };
}

describe('isFlagOn', () => {
    let consoleError;

    beforeEach(() => {
        resetServerFlagsForTests();
        consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => consoleError.mockRestore());

    test('is true when LaunchDarkly serves true for the shared context', async () => {
        const client = fakeClient({ value: true });
        const initClient = jest.fn(() => client);
        expect(await isFlagOn('web-rag-chat', { sdkKey: 'sdk-key', initClient })).toBe(true);
        expect(initClient).toHaveBeenCalledWith('sdk-key');
        expect(client.waitForInitialization).toHaveBeenCalledWith({ timeoutSeconds: 2 });
        expect(client.boolVariation).toHaveBeenCalledWith('web-rag-chat', FLAG_CONTEXT, false);
    });

    test('is false when LaunchDarkly serves false', async () => {
        expect(await isFlagOn('web-rag-chat', { sdkKey: 'sdk-key', initClient: () => fakeClient({ value: false }) })).toBe(false);
    });

    test.each([undefined, '', 'undefined'])('is false without calling LaunchDarkly when the SDK key is %p', async (sdkKey) => {
        const initClient = jest.fn();
        expect(await isFlagOn('web-rag-chat', { sdkKey, initClient })).toBe(false);
        expect(initClient).not.toHaveBeenCalled();
        expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('LAUNCHDARKLY_SDK_KEY is not set'));
    });

    test('is false when LaunchDarkly cannot be reached in time', async () => {
        const initClient = () => fakeClient({ initError: new Error('timed out') });
        expect(await isFlagOn('web-rag-chat', { sdkKey: 'sdk-key', initClient })).toBe(false);
        expect(consoleError).toHaveBeenCalled();
    });

    test('is false when evaluation fails', async () => {
        const initClient = () => fakeClient({ evalError: new Error('boom') });
        expect(await isFlagOn('web-rag-chat', { sdkKey: 'sdk-key', initClient })).toBe(false);
    });

    test('is false for a non-boolean answer', async () => {
        expect(await isFlagOn('web-rag-chat', { sdkKey: 'sdk-key', initClient: () => fakeClient({ value: 'yes' }) })).toBe(false);
    });

    test('reuses one client across calls', async () => {
        const initClient = jest.fn(() => fakeClient());
        await isFlagOn('web-rag-chat', { sdkKey: 'sdk-key', initClient });
        await isFlagOn('web-rag-chat', { sdkKey: 'sdk-key', initClient });
        expect(initClient).toHaveBeenCalledTimes(1);
    });
});
