/**
 * ABOUTME: Integration tests for the read-only /api/entries routes against the real database.
 * ABOUTME: Covers the URLs siteconfig.json declares and the JSON shape PostDao expects back.
 *
 * The environment pragma has to sit in this file's first docblock, so the ABOUTME
 * lines live here with it rather than in line comments above.
 *
 * @jest-environment node
 */

import { loadDatabaseEnv } from '@/lib/data/loadDatabaseEnv';
import { routeContext } from '../../../support/route-context';

loadDatabaseEnv();

// These tests query the real database over the network, so allow well beyond Jest's
// five second default to absorb connection setup and parallel query load.
jest.setTimeout(30000);

import Database from '@/lib/data/Database';
import PostRepository from '@/lib/data/PostRepository';
import { GET as getEntry } from '@/app/api/entries/[id]/route';
import { GET as getLatest } from '@/app/api/entries/latest/[page]/route';
import { GET as getNext } from '@/app/api/entries/[id]/next/route';
import { GET as getPrev } from '@/app/api/entries/[id]/prev/route';
import { GET as getSearchIndex } from '@/app/api/entries/search/route';
import { GET as getSearch } from '@/app/api/entries/search/[numEntries]/route';
import { GET as getTagged } from '@/app/api/entries/tagged/[tag]/[page]/route';

function request(url = 'http://localhost/api/entries') {
    return new Request(url);
}

// Found responses live as long as the hourly ISR interval; misses go stale within a minute,
// so a newly published post isn't hidden behind a cached 404.
const CACHED = 'public, s-maxage=3600, stale-while-revalidate=86400';
const NOT_FOUND = 'public, s-maxage=60, stale-while-revalidate=86400';

afterAll(async () => {
    await Database.getInstance().close();
});

describe('GET /api/entries/[id]', () => {
    it('returns the requested post as JSON', async () => {
        const response = await getEntry(request(), routeContext({ id: '4' }));
        expect(response.status).toBe(200);
        const post = await response.json();
        expect(post.entryId).toBe(4);
        expect(post.title).toBe('Trip Report: Joshua Tree Climbing Trip');
    });

    it('lets the CDN cache the post', async () => {
        const response = await getEntry(request(), routeContext({ id: '4' }));
        expect(response.headers.get('Cache-Control')).toBe(CACHED);
    });

    it('caches a 404 only briefly', async () => {
        const response = await getEntry(request(), routeContext({ id: '99999999' }));
        expect(response.headers.get('Cache-Control')).toBe(NOT_FOUND);
    });

    it('includes nested attachments', async () => {
        const response = await getEntry(request(), routeContext({ id: '4' }));
        const post = await response.json();
        expect(post.attachments.length).toBeGreaterThan(0);
        expect(post.attachments[0]).toHaveProperty('fileName');
    });

    it('responds 404 for a post that does not exist', async () => {
        const response = await getEntry(request(), routeContext({ id: '99999999' }));
        expect(response.status).toBe(404);
    });

    it('responds 404 for a non-numeric id rather than failing', async () => {
        const response = await getEntry(request(), routeContext({ id: 'bogus' }));
        expect(response.status).toBe(404);
    });
});

describe('GET /api/entries/latest/[page]', () => {
    it('returns an array of posts', async () => {
        const response = await getLatest(request(), routeContext({ page: '0' }));
        expect(response.status).toBe(200);
        const posts = await response.json();
        expect(Array.isArray(posts)).toBe(true);
        expect(posts).toHaveLength(10);
    });

    it('lets the CDN cache the page', async () => {
        const response = await getLatest(request(), routeContext({ page: '0' }));
        expect(response.headers.get('Cache-Control')).toBe(CACHED);
    });

    it('honours the pageSize query parameter', async () => {
        const response = await getLatest(
            request('http://localhost/api/entries/latest/0?pageSize=3'),
            routeContext({ page: '0' })
        );
        const posts = await response.json();
        expect(posts).toHaveLength(3);
    });

    it('supports pageSize=1, which is how getLatestPost reads the newest post', async () => {
        const response = await getLatest(
            request('http://localhost/api/entries/latest/0?pageSize=1'),
            routeContext({ page: '0' })
        );
        const posts = await response.json();
        expect(posts).toHaveLength(1);
        expect(posts[0]).toHaveProperty('entryId');
    });

    it('returns distinct posts for successive pages', async () => {
        const first = await (await getLatest(
            request('http://localhost/api/entries/latest/0?pageSize=5'), routeContext({ page: '0' })
        )).json();
        const second = await (await getLatest(
            request('http://localhost/api/entries/latest/1?pageSize=5'), routeContext({ page: '1' })
        )).json();
        const overlap = first.map(p => p.entryId).filter(id => second.some(p => p.entryId === id));
        expect(overlap).toEqual([]);
    });

    it('falls back to page zero when the page is not a number', async () => {
        const response = await getLatest(request(), routeContext({ page: 'bogus' }));
        const posts = await response.json();
        const firstPage = await (await getLatest(request(), routeContext({ page: '0' }))).json();
        expect(posts.map(p => p.entryId)).toEqual(firstPage.map(p => p.entryId));
    });

    it('returns an empty array past the end of the data', async () => {
        const response = await getLatest(request(), routeContext({ page: '100000' }));
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual([]);
    });
});

describe('GET /api/entries/latest/[page] excludeEntryId', () => {
    let getEntries;

    beforeEach(() => {
        getEntries = jest.spyOn(PostRepository.getInstance(), 'getEntries').mockResolvedValue([]);
    });

    afterEach(() => {
        getEntries.mockRestore();
    });

    it('leaves out the entry named by excludeEntryId', async () => {
        await getLatest(request('http://localhost/api/entries/latest/2?pageSize=5&excludeEntryId=77'), routeContext({ page: '2' }));
        expect(getEntries).toHaveBeenCalledWith(2, 5, { excludeEntryId: 77 });
    });

    it('leaves nothing out without the parameter', async () => {
        await getLatest(request('http://localhost/api/entries/latest/2?pageSize=5'), routeContext({ page: '2' }));
        expect(getEntries).toHaveBeenCalledWith(2, 5, { excludeEntryId: null });
    });

    it('leaves nothing out when the value is not a number', async () => {
        await getLatest(request('http://localhost/api/entries/latest/0?excludeEntryId=yes'), routeContext({ page: '0' }));
        expect(getEntries).toHaveBeenCalledWith(0, 10, { excludeEntryId: null });
    });
});

describe('GET /api/entries/[id]/next', () => {
    it('returns the chronologically newer post', async () => {
        const response = await getNext(request(), routeContext({ id: '4' }));
        expect(response.status).toBe(200);
        const post = await response.json();
        expect(post.entryId).toBeGreaterThan(0);
        expect(post.datePosted >= '2003-12-11').toBe(true);
    });

    it('lets the CDN cache the post', async () => {
        const response = await getNext(request(), routeContext({ id: '4' }));
        expect(response.headers.get('Cache-Control')).toBe(CACHED);
    });

    it('responds 404 at the newest post', async () => {
        const [newest] = await (await getLatest(
            request('http://localhost/api/entries/latest/0?pageSize=1'), routeContext({ page: '0' })
        )).json();
        const response = await getNext(request(), routeContext({ id: String(newest.entryId) }));
        expect(response.status).toBe(404);
        expect(response.headers.get('Cache-Control')).toBe(NOT_FOUND);
    });

    it('responds 404 for an unknown id', async () => {
        const response = await getNext(request(), routeContext({ id: '99999999' }));
        expect(response.status).toBe(404);
    });
});

describe('GET /api/entries/[id]/prev', () => {
    it('returns the chronologically older post', async () => {
        const response = await getPrev(request(), routeContext({ id: '5' }));
        expect(response.status).toBe(200);
        const post = await response.json();
        expect(post).toHaveProperty('entryId');
    });

    it('lets the CDN cache the post', async () => {
        const response = await getPrev(request(), routeContext({ id: '5' }));
        expect(response.headers.get('Cache-Control')).toBe(CACHED);
    });

    it('caches a 404 only briefly', async () => {
        const response = await getPrev(request(), routeContext({ id: '99999999' }));
        expect(response.status).toBe(404);
        expect(response.headers.get('Cache-Control')).toBe(NOT_FOUND);
    });

    it('round-trips with next', async () => {
        const prev = await (await getPrev(request(), routeContext({ id: '5' }))).json();
        const back = await (await getNext(request(), routeContext({ id: String(prev.entryId) }))).json();
        expect(back.entryId).toBe(5);
    });

    it('responds 404 for an unknown id', async () => {
        const response = await getPrev(request(), routeContext({ id: '99999999' }));
        expect(response.status).toBe(404);
    });
});

describe('GET /api/entries/search', () => {
    it('returns a stub for every post, however old', async () => {
        const response = await getSearchIndex(request());
        expect(response.status).toBe(200);
        const stubs = await response.json();
        const total = (await PostRepository.getInstance().getSearchStubs(100000)).length;
        expect(stubs).toHaveLength(total);
        expect(stubs.find(s => s.entryId === 4).title).toBe('Trip Report: Joshua Tree Climbing Trip');
    });

    it('lets the CDN cache the stubs', async () => {
        const response = await getSearchIndex(request());
        expect(response.headers.get('Cache-Control')).toBe(CACHED);
    });
});

describe('GET /api/entries/search/[numEntries]', () => {
    it('returns the requested number of stubs', async () => {
        const response = await getSearch(request(), routeContext({ numEntries: '25' }));
        expect(response.status).toBe(200);
        const stubs = await response.json();
        expect(stubs).toHaveLength(25);
    });

    it('returns compact stubs: the fields search results show, plus the searchable words', async () => {
        const stubs = await (await getSearch(request(), routeContext({ numEntries: '1' }))).json();
        expect(Object.keys(stubs[0]).sort()).toEqual(['datePosted', 'entryId', 'text', 'title']);
    });

    it('lets the CDN cache the stubs', async () => {
        const response = await getSearch(request(), routeContext({ numEntries: '1' }));
        expect(response.headers.get('Cache-Control')).toBe(CACHED);
    });

    it('returns every post when the parameter is not a number', async () => {
        const response = await getSearch(request(), routeContext({ numEntries: 'bogus' }));
        expect(response.status).toBe(200);
        const total = (await PostRepository.getInstance().getSearchStubs(100000)).length;
        expect(await response.json()).toHaveLength(total);
    });
});

describe('GET /api/entries/tagged/[tag]/[page]', () => {
    it('returns the posts with that tag, newest first', async () => {
        const response = await getTagged(request(), routeContext({ tag: 'joshuatree', page: '0' }));
        expect(response.status).toBe(200);
        const posts = await response.json();
        expect(posts.map(p => p.entryId)).toEqual([1439, 1438, 4]);
    });

    it('lets the CDN cache the page', async () => {
        const response = await getTagged(request(), routeContext({ tag: 'joshuatree', page: '0' }));
        expect(response.headers.get('Cache-Control')).toBe(CACHED);
    });

    it('honours the pageSize query parameter', async () => {
        const response = await getTagged(
            request('http://localhost/api/entries/tagged/joshuatree/1?pageSize=2'),
            routeContext({ tag: 'joshuatree', page: '1' })
        );
        const posts = await response.json();
        expect(posts.map(p => p.entryId)).toEqual([4]);
    });

    it('decodes a URL-encoded tag', async () => {
        const response = await getTagged(request(), routeContext({ tag: encodeURIComponent('at&t'), page: '0' }));
        const posts = await response.json();
        expect(posts).toHaveLength(1);
        expect(posts[0].tags).toContain('at&t');
    });

    it('decodes an encoded slash in a tag', async () => {
        const response = await getTagged(request(), routeContext({ tag: encodeURIComponent('9/11'), page: '0' }));
        const posts = await response.json();
        expect(posts).toHaveLength(1);
        expect(posts[0].tags).toContain('9/11');
    });

    it('falls back to page zero when the page is not a number', async () => {
        const response = await getTagged(request(), routeContext({ tag: 'joshuatree', page: 'bogus' }));
        const posts = await response.json();
        expect(posts[0].entryId).toBe(1439);
    });

    it('returns an empty array for a tag nobody uses', async () => {
        const response = await getTagged(request(), routeContext({ tag: 'no-such-tag-anywhere', page: '0' }));
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual([]);
    });
});
