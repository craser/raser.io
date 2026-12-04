// ABOUTME: The feature flags the UI reads, evaluated on the server and handed to pages as static props.
// ABOUTME: Keeps LaunchDarkly out of the browser; a flag change shows up when ISR next regenerates a page.

import { isFlagOn } from '@/lib/flags/serverFlags';
import { ASK_CLIENT_FLAG, ASK_FLAG_KEY } from '@/lib/ask/config';
import SiteConfig from '@/lib/SiteConfig';

/** Name components ask for (FeatureEnabled's `feature`) → LaunchDarkly flag key. */
export const PAGE_FLAGS = {
    navSearch: 'nav-search',
    [ASK_CLIENT_FLAG]: ASK_FLAG_KEY,
    showRecentTracks: 'show-recent-tracks'
};

/**
 * @param options passed to isFlagOn; sdkKey defaults to this environment's LaunchDarkly server key
 * @returns {Promise<Object<string, boolean>>} every PAGE_FLAGS name mapped to on/off; off on any failure
 */
export async function getPageFlags(options = {}) {
    const resolved = 'sdkKey' in options
        ? options
        : { ...options, sdkKey: new SiteConfig().getValue('launchdarkly.sdkKey') };
    const names = Object.keys(PAGE_FLAGS);
    const values = await Promise.all(names.map((name) => isFlagOn(PAGE_FLAGS[name], resolved)));
    return Object.fromEntries(names.map((name, i) => [name, values[i]]));
}

/**
 * Wraps a page's getStaticProps so its props also carry `flags`, which _app hands to FeatureFlagProvider.
 * Results without props (notFound, redirect) pass through untouched.
 */
export function withPageFlags(getStaticProps, options) {
    return async (context) => {
        const result = await getStaticProps(context);
        if (!result?.props) {
            return result;
        }
        return { ...result, props: { ...result.props, flags: await getPageFlags(options) } };
    };
}
