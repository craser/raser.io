/**
 * ABOUTME: Tests for page flags: the UI's flags evaluated on the server and added to a page's static props.
 * ABOUTME: The LaunchDarkly client is a fake passed in through initClient; nothing connects to LaunchDarkly.
 *
 * @jest-environment node
 */

jest.mock('@launchdarkly/node-server-sdk', () => ({ init: jest.fn() }));

import { getPageFlags, withPageFlags, PAGE_FLAGS } from '@/lib/flags/pageFlags';
import { resetServerFlagsForTests } from '@/lib/flags/serverFlags';

function fakeInit(values) {
    return () => ({
        waitForInitialization: () => Promise.resolve(),
        variation: (key, context, defaultValue) => Promise.resolve(key in values ? values[key] : defaultValue)
    });
}

const ALL_ON = { 'nav-search': true, 'web-rag-chat': true, 'show-recent-tracks': true };

describe('getPageFlags', () => {
    let consoleError;

    beforeEach(() => {
        resetServerFlagsForTests();
        consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => consoleError.mockRestore());

    test('names the flags the UI reads, keyed the way components ask for them', () => {
        expect(PAGE_FLAGS).toEqual({
            navSearch: 'nav-search',
            webRagChat: 'web-rag-chat',
            showRecentTracks: 'show-recent-tracks'
        });
    });

    test('reports each flag as LaunchDarkly serves it', async () => {
        const initClient = fakeInit({ 'nav-search': true, 'web-rag-chat': false, 'show-recent-tracks': true });
        expect(await getPageFlags({ sdkKey: 'sdk-key', initClient })).toEqual({
            navSearch: true,
            webRagChat: false,
            showRecentTracks: true
        });
    });

    test('reports every flag as off without an SDK key', async () => {
        expect(await getPageFlags({ sdkKey: undefined })).toEqual({
            navSearch: false,
            webRagChat: false,
            showRecentTracks: false
        });
    });
});

describe('withPageFlags', () => {
    let consoleError;

    beforeEach(() => {
        resetServerFlagsForTests();
        consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => consoleError.mockRestore());

    const options = { sdkKey: 'sdk-key', initClient: fakeInit(ALL_ON) };

    test('adds the flags to the page props and keeps everything else', async () => {
        const getStaticProps = withPageFlags(async () => ({ props: { post: 'p' }, revalidate: 60 }), options);
        expect(await getStaticProps({})).toEqual({
            props: { post: 'p', flags: { navSearch: true, webRagChat: true, showRecentTracks: true } },
            revalidate: 60
        });
    });

    test('passes the context through to the page', async () => {
        const inner = jest.fn(async () => ({ props: {} }));
        await withPageFlags(inner, options)({ params: { postId: '7' } });
        expect(inner).toHaveBeenCalledWith({ params: { postId: '7' } });
    });

    test('leaves a notFound result alone', async () => {
        const getStaticProps = withPageFlags(async () => ({ notFound: true, revalidate: 60 }), options);
        expect(await getStaticProps({})).toEqual({ notFound: true, revalidate: 60 });
    });

    test('lets errors from the page propagate', async () => {
        const getStaticProps = withPageFlags(async () => { throw new Error('db down'); }, options);
        await expect(getStaticProps({})).rejects.toThrow('db down');
    });
});
