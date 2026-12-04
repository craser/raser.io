/**
 * ABOUTME: Tests for rebuilding a local post folder from a published post: the files written, the downloads,
 * ABOUTME: refusing to overwrite a folder, and the checks run on the result. Uses real temporary folders.
 *
 * @jest-environment node
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Puller from '@/lib/publish/Puller';
import PublishError from '@/lib/publish/PublishError';
import { CDN_BASE_URL } from '@/lib/publish/constants';

let root;

beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-pull-'));
});

afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
});

const POST = {
    entryId: 3422,
    title: 'This Site is Not a Portfolio',
    intro: `<p><img src="${CDN_BASE_URL}/hero.jpg" alt="A fire"></p>`,
    body: `<p><a href="${CDN_BASE_URL}/route.pdf">Route</a></p>`,
    datePosted: '2026-11-16 21:54:00.000000',
    imageFileName: 'hero.jpg',
    imageFileType: 'image',
    viaUrl: null,
    viaTitle: null,
    viaText: null,
    tags: ['portfolio'],
    attachments: [
        { fileName: 'hero.jpg', fileType: 'image', title: 'A fire', description: null, isGalleryImage: 'false' },
        { fileName: 'route.pdf', fileType: 'document', title: 'route.pdf', description: null, isGalleryImage: 'false' }
    ],
    pinned: true
};

function reader(post = POST) {
    return { getPost: jest.fn(async entryId => (post && entryId === post.entryId ? post : null)) };
}

/** A fetch answering with the file's name as its bytes, or 404 for the names given. */
function cdnFetch(notFound = []) {
    return jest.fn(async (url) => {
        const name = decodeURIComponent(url.slice(CDN_BASE_URL.length + 1));
        if (notFound.includes(name)) {
            return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
        }
        return { ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode(`bytes of ${name}`).buffer };
    });
}

function puller(options = {}) {
    return new Puller({ reader: reader(options.post), fetch: options.fetch ?? cdnFetch(), log: () => {} });
}

const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf-8');

describe('Puller', () => {
    test('writes post.json, intro.html, body.html and the downloaded files', async () => {
        const dir = path.join(root, 'portfolio');

        const result = await puller().pull(3422, dir);

        expect(result.status).toBe('pulled');
        expect(JSON.parse(read(dir, 'post.json'))).toMatchObject({
            title: 'This Site is Not a Portfolio',
            titleImage: 'images/hero.jpg',
            pinned: true,
            entryId: 3422
        });
        expect(read(dir, 'intro.html')).toBe('<p><img src="images/hero.jpg" alt="A fire"></p>');
        expect(read(dir, 'body.html')).toBe('<p><a href="docs/route.pdf">Route</a></p>');
        expect(read(dir, 'images/hero.jpg')).toBe('bytes of hero.jpg');
        expect(read(dir, 'docs/route.pdf')).toBe('bytes of route.pdf');
    });

    test('checks the result the way a publish would, and finds a modern post round-trips cleanly', async () => {
        const result = await puller().pull(3422, path.join(root, 'portfolio'));

        expect(result.problems).toEqual([]);
        expect(result.differences).toEqual([]);
        expect(result.warnings).toEqual([]);
    });

    test('refuses to touch a folder that already exists', async () => {
        const dir = path.join(root, 'portfolio');
        fs.mkdirSync(dir);
        fs.writeFileSync(path.join(dir, 'keep.txt'), 'mine');

        await expect(puller().pull(3422, dir)).rejects.toThrow(PublishError);
        expect(fs.readdirSync(dir)).toEqual(['keep.txt']);
    });

    test('fails without creating a folder when there is no such entry', async () => {
        const dir = path.join(root, 'nothing');

        await expect(puller().pull(99, dir)).rejects.toThrow('There is no entry 99.');
        expect(fs.existsSync(dir)).toBe(false);
    });

    test('carries on without a file the CDN does not have, and says so', async () => {
        const dir = path.join(root, 'portfolio');

        const result = await puller({ fetch: cdnFetch(['route.pdf']) }).pull(3422, dir);

        expect(fs.existsSync(path.join(dir, 'docs/route.pdf'))).toBe(false);
        expect(read(dir, 'body.html')).toBe(`<p><a href="${CDN_BASE_URL}/route.pdf">Route</a></p>`);
        expect(result.warnings).toEqual(['route.pdf could not be downloaded (HTTP 404); its links stay on the CDN.']);
        expect(result.differences).toEqual(['attachments: route.pdf would be removed']);
    });

    test('removes the half-made folder when something else fails', async () => {
        const dir = path.join(root, 'portfolio');
        const fetch = jest.fn(async () => {
            throw new Error('network down');
        });

        await expect(puller({ fetch }).pull(3422, dir)).rejects.toThrow('network down');
        expect(fs.existsSync(dir)).toBe(false);
    });
});
