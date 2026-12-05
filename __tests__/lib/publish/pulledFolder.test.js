/**
 * ABOUTME: Tests for turning a published post, as the database holds it, back into a post folder's contents,
 * ABOUTME: and for listing what republishing that folder would change.
 *
 * @jest-environment node
 */

import { buildPulledFolder, folderNameFor, roundTripDifferences } from '@/lib/publish/pulledFolder';
import { buildPostRecord } from '@/lib/publish/postRecord';

import { CDN_BASE_URL as CDN } from '@/lib/publish/constants';

function attachment(fileName, overrides = {}) {
    return {
        attachmentId: 1,
        fileName,
        fileType: 'image',
        mimeType: 'image/jpeg',
        title: fileName,
        description: null,
        isGalleryImage: 'false',
        ...overrides
    };
}

function post(overrides = {}) {
    return {
        entryId: 3422,
        title: 'This Site is Not a Portfolio',
        intro: '<p><img src="https://raserio.b-cdn.net/hero.jpg" alt="A fire"></p>',
        body: '<p>See <a href="https://raserio.b-cdn.net/route.pdf">the route</a> and <a href="https://example.com/x.jpg">this</a>.</p>',
        datePosted: '2026-11-16 21:54:00.000000',
        imageFileName: 'hero.jpg',
        imageFileType: 'image',
        viaUrl: null,
        viaTitle: null,
        viaText: null,
        tags: ['portfolio'],
        attachments: [
            attachment('hero.jpg', { title: 'A fire' }),
            attachment('route.pdf', { fileType: 'document', mimeType: 'application/pdf', description: 'Turn by turn' })
        ],
        ...overrides
    };
}

describe('buildPulledFolder', () => {
    test('writes post.json the way the publisher reads it', () => {
        const folder = buildPulledFolder(post(), { pinned: true, cdnBaseUrl: CDN });

        expect(folder.post).toEqual({
            title: 'This Site is Not a Portfolio',
            datePosted: '2026-11-16 21:54',
            titleImage: 'images/hero.jpg',
            via: { url: null, title: null, text: null },
            tags: ['portfolio'],
            pinned: true,
            attachments: [
                { path: 'images/hero.jpg', title: 'A fire', description: null, gallery: false },
                { path: 'docs/route.pdf', title: 'route.pdf', description: 'Turn by turn', gallery: false }
            ],
            entryId: 3422
        });
    });

    test('lists each file with the CDN URL to download it from', () => {
        const folder = buildPulledFolder(post(), { pinned: false, cdnBaseUrl: CDN });

        expect(folder.files).toEqual([
            { path: 'images/hero.jpg', name: 'hero.jpg', url: 'https://raserio.b-cdn.net/hero.jpg' },
            { path: 'docs/route.pdf', name: 'route.pdf', url: 'https://raserio.b-cdn.net/route.pdf' }
        ]);
    });

    test('points CDN links to the post\'s own files back at the folder, and leaves other links alone', () => {
        const folder = buildPulledFolder(post(), { pinned: false, cdnBaseUrl: CDN });

        expect(folder.intro).toBe('<p><img src="images/hero.jpg" alt="A fire"></p>');
        expect(folder.body).toBe('<p>See <a href="docs/route.pdf">the route</a> and <a href="https://example.com/x.jpg">this</a>.</p>');
    });

    test('recognises both encoded and unencoded CDN URLs for a file name with a space', () => {
        const folder = buildPulledFolder(post({
            intro: '<img src="https://raserio.b-cdn.net/my%20ride.jpg" alt=""><img src="https://raserio.b-cdn.net/my ride.jpg" alt="">',
            imageFileName: null,
            attachments: [attachment('my ride.jpg')]
        }), { pinned: false, cdnBaseUrl: CDN });

        expect(folder.intro).toBe('<img src="images/my ride.jpg" alt=""><img src="images/my ride.jpg" alt="">');
    });

    test('puts maps with the images, and the title image in images/ whatever its attachment type', () => {
        const folder = buildPulledFolder(post({
            imageFileName: 'scan.gif',
            attachments: [attachment('ride.gpx', { fileType: 'map' }), attachment('scan.gif', { fileType: 'document' })]
        }), { pinned: false, cdnBaseUrl: CDN });

        expect(folder.files.map(file => file.path)).toEqual(['images/ride.gpx', 'images/scan.gif']);
        expect(folder.post.titleImage).toBe('images/scan.gif');
    });

    test('downloads a title image that is not one of the post\'s attachments', () => {
        const folder = buildPulledFolder(post({ attachments: [] }), { pinned: false, cdnBaseUrl: CDN });

        expect(folder.files).toEqual([{ path: 'images/hero.jpg', name: 'hero.jpg', url: 'https://raserio.b-cdn.net/hero.jpg' }]);
        expect(folder.post.titleImage).toBe('images/hero.jpg');
        expect(folder.post.attachments).toEqual([]);
    });

    test('keeps one file for an attachment listed twice, and says so', () => {
        const folder = buildPulledFolder(post({ imageFileName: null, attachments: [attachment('a.jpg'), attachment('a.jpg')] }),
            { pinned: false, cdnBaseUrl: CDN });

        expect(folder.files.map(file => file.path)).toEqual(['images/a.jpg']);
        expect(folder.post.attachments).toHaveLength(1);
        expect(folder.warnings).toEqual(['a.jpg is attached twice; the folder has it once.']);
    });

    test('leaves out files that could not be downloaded, keeping their links on the CDN', () => {
        const folder = buildPulledFolder(post(), { pinned: false, cdnBaseUrl: CDN, missing: new Set(['hero.jpg']) });

        expect(folder.files.map(file => file.path)).toEqual(['docs/route.pdf']);
        expect(folder.post.titleImage).toBeNull();
        expect(folder.post.attachments.map(a => a.path)).toEqual(['docs/route.pdf']);
        expect(folder.intro).toBe('<p><img src="https://raserio.b-cdn.net/hero.jpg" alt="A fire"></p>');
    });

    test('maps gallery flags, via, and empty intro or body', () => {
        const folder = buildPulledFolder(post({
            intro: null,
            body: null,
            imageFileName: null,
            viaUrl: 'https://v.example',
            viaTitle: 'V',
            viaText: 'via',
            attachments: [attachment('g.jpg', { isGalleryImage: 'true', title: null })]
        }), { pinned: false, cdnBaseUrl: CDN });

        expect(folder.intro).toBe('');
        expect(folder.body).toBe('');
        expect(folder.post.via).toEqual({ url: 'https://v.example', title: 'V', text: 'via' });
        expect(folder.post.attachments).toEqual([{ path: 'images/g.jpg', title: 'g.jpg', description: null, gallery: true }]);
    });
});

describe('folderNameFor', () => {
    test('turns the title into a folder name', () => {
        expect(folderNameFor({ title: 'This Site is Not a Portfolio!', entryId: 3422 })).toBe('this-site-is-not-a-portfolio');
    });

    test('falls back to the entry ID when the title has no usable characters', () => {
        expect(folderNameFor({ title: '¿?', entryId: 7 })).toBe('entry-7');
    });
});

describe('roundTripDifferences', () => {
    /** What republishing the pulled folder would write, built the way the publisher builds it. */
    function republished(original, pinned = false) {
        const pulled = buildPulledFolder(original, { pinned, cdnBaseUrl: CDN });
        const files = pulled.files.map(file => ({
            path: file.path,
            name: file.name,
            kind: file.name.endsWith('.gpx') ? 'map' : file.path.startsWith('docs/') ? 'document' : 'image',
            mimeType: 'application/octet-stream'
        }));
        return buildPostRecord(
            { post: pulled.post, intro: pulled.intro, body: pulled.body, files },
            { entryId: original.entryId, datePosted: pulled.post.datePosted, lastUpdated: '2026-12-04 12:00:00' }
        );
    }

    test('finds nothing to change for a post the publisher wrote', () => {
        const original = post();

        expect(roundTripDifferences(original, true, republished(original, true))).toEqual([]);
    });

    test('keeps a date\'s seconds, so an older post\'s time survives a republish', () => {
        const original = post({ datePosted: '2007-06-21 09:15:42.000000' });

        expect(buildPulledFolder(original, { pinned: false, cdnBaseUrl: CDN }).post.datePosted).toBe('2007-06-21 09:15:42');
        expect(roundTripDifferences(original, false, republished(original))).toEqual([]);
    });

    test('notices a title image that a republish would add as an attachment', () => {
        const original = post({ attachments: [], intro: '<p>i</p>', body: '' });

        expect(roundTripDifferences(original, false, republished(original)))
            .toEqual(['attachments: hero.jpg would be added']);
    });

    test('notices an attachment type a republish would change', () => {
        const original = post({
            imageFileName: 'scan.gif',
            intro: '<p>i</p>',
            body: '',
            attachments: [attachment('scan.gif', { fileType: 'document' })]
        });

        expect(roundTripDifferences(original, false, republished(original)))
            .toEqual(['attachments: scan.gif type document would become image']);
    });
});
