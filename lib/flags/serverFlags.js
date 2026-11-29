// ABOUTME: Evaluates LaunchDarkly flags on the server, for endpoints that must obey the same switch as their UI.
// ABOUTME: Fails closed: no SDK key, no connection, or any error reads as "off".

import { init } from '@launchdarkly/node-server-sdk';
import { FLAG_CONTEXT } from '@/lib/flags/flagContext';

/** One client per server instance; parked on globalThis so dev-mode module reloads reuse it. */
const CLIENT_KEY = Symbol.for('raser.io.launchdarkly.serverClient');

const DEFAULT_TIMEOUT_SECONDS = 2;

// SiteConfig renders an unset environment variable as the string "undefined".
const isMissing = (value) => value === undefined || value === null || value === '' || value === 'undefined';

function getClient(sdkKey, initClient) {
    if (!globalThis[CLIENT_KEY]) {
        globalThis[CLIENT_KEY] = initClient(sdkKey);
    }
    return globalThis[CLIENT_KEY];
}

/**
 * @param flagKey {string} the flag's key as LaunchDarkly shows it, e.g. 'web-rag-chat'
 * @param sdkKey {string} the LaunchDarkly server-side SDK key for this environment
 * @param timeoutSeconds {number} how long to wait for the first connection
 * @param initClient {function(string): object} LaunchDarkly's init; replaceable in tests
 * @returns {Promise<boolean>} true only when LaunchDarkly says the flag is on
 */
export async function isFlagOn(flagKey, { sdkKey, timeoutSeconds = DEFAULT_TIMEOUT_SECONDS, initClient = init } = {}) {
    if (isMissing(sdkKey)) {
        console.error(`flags: LAUNCHDARKLY_SDK_KEY is not set; treating ${flagKey} as off`);
        return false;
    }
    try {
        const client = getClient(sdkKey, initClient);
        await client.waitForInitialization({ timeoutSeconds });
        return (await client.boolVariation(flagKey, FLAG_CONTEXT, false)) === true;
    } catch (error) {
        console.error(`flags: could not evaluate ${flagKey}; treating it as off`, error);
        return false;
    }
}

/** Forgets the cached client. For tests only. */
export function resetServerFlagsForTests() {
    delete globalThis[CLIENT_KEY];
}
