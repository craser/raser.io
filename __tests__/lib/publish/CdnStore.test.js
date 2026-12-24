/**
 * ABOUTME: Tests for the publisher's Bunny storage zone client.
 * ABOUTME: Injects a fake fetch; no network.
 *
 * @jest-environment node
 */

import CdnStore from '@/lib/publish/CdnStore';
import PublishError from '@/lib/publish/PublishError';

const fetchReturns = (status, body = null) => jest.fn().mockResolvedValue(new Response(body, { status }));

const store = (fetch) => new CdnStore({ host: 'la.storage.bunnycdn.com', zone: 'raserio', accessKey: 'test-key', fetch });

describe('list', () => {
    test('asks for the zone root with the access key', async () => {
        const fetch = fetchReturns(200, '[]');

        await store(fetch).list();

        expect(fetch).toHaveBeenCalledWith(
            'https://la.storage.bunnycdn.com/raserio/',
            expect.objectContaining({ headers: expect.objectContaining({ AccessKey: 'test-key' }) })
        );
    });

    test('maps file names to upper-case checksums and skips directories', async () => {
        const fetch = fetchReturns(200, JSON.stringify([
            { ObjectName: 'hero.jpg', IsDirectory: false, Checksum: 'ab12' },
            { ObjectName: 'maps', IsDirectory: true, Checksum: null },
            { ObjectName: 'old.gif', IsDirectory: false, Checksum: null }
        ]));

        const listing = await store(fetch).list();

        expect([...listing.entries()]).toEqual([['hero.jpg', 'AB12'], ['old.gif', null]]);
    });

    test('a failed listing is a PublishError naming the status', async () => {
        const promise = store(fetchReturns(401)).list();

        await expect(promise).rejects.toThrow(PublishError);
        await expect(store(fetchReturns(401)).list()).rejects.toThrow(/HTTP 401/);
    });

    test('asks for a folder with a trailing slash', async () => {
        const fetch = fetchReturns(200, '[]');

        await store(fetch).list('resized/640');

        expect(fetch).toHaveBeenCalledWith('https://la.storage.bunnycdn.com/raserio/resized/640/', expect.anything());
    });

    test('a folder that does not exist yet is empty', async () => {
        await expect(store(fetchReturns(404)).list('resized/640')).resolves.toEqual(new Map());
    });

    test('a missing zone root is still an error', async () => {
        await expect(store(fetchReturns(404)).list()).rejects.toThrow(/HTTP 404/);
    });
});

describe('upload', () => {
    test('PUTs the bytes to the encoded name', async () => {
        const fetch = fetchReturns(201);
        const bytes = Buffer.from('x');

        await store(fetch).upload('my photo.jpg', bytes, 'image/jpeg');

        expect(fetch).toHaveBeenCalledWith('https://la.storage.bunnycdn.com/raserio/my%20photo.jpg', {
            method: 'PUT',
            headers: { AccessKey: 'test-key', 'Content-Type': 'image/jpeg' },
            body: bytes
        });
    });

    test('keeps the folders of a path, encoding each part', async () => {
        const fetch = fetchReturns(201);

        await store(fetch).upload('resized/640/my photo.jpg.webp', Buffer.from('x'), 'image/webp');

        expect(fetch).toHaveBeenCalledWith(
            'https://la.storage.bunnycdn.com/raserio/resized/640/my%20photo.jpg.webp',
            expect.objectContaining({ method: 'PUT' })
        );
    });

    test('a failed upload is a PublishError naming the file and status', async () => {
        await expect(store(fetchReturns(500)).upload('my photo.jpg', Buffer.from('x'), 'image/jpeg'))
            .rejects.toThrow(/my photo\.jpg.*HTTP 500/);
    });
});

describe('delete', () => {
    test('DELETEs the encoded name with the access key', async () => {
        const fetch = fetchReturns(200);

        await store(fetch).delete('my photo.jpg');

        expect(fetch).toHaveBeenCalledWith('https://la.storage.bunnycdn.com/raserio/my%20photo.jpg', {
            method: 'DELETE',
            headers: { AccessKey: 'test-key' }
        });
    });

    test('a file that is already gone counts as deleted', async () => {
        await expect(store(fetchReturns(404)).delete('gone.jpg')).resolves.toBeUndefined();
    });

    test('a failed delete is a PublishError naming the file and status', async () => {
        await expect(store(fetchReturns(500)).delete('hero.jpg')).rejects.toThrow(/hero\.jpg.*HTTP 500/);
    });
});

describe('download', () => {
    test('GETs the file with the access key and returns its bytes', async () => {
        const fetch = fetchReturns(200, 'the bytes');

        const bytes = await store(fetch).download('my photo.jpg');

        expect(fetch).toHaveBeenCalledWith('https://la.storage.bunnycdn.com/raserio/my%20photo.jpg', {
            headers: { AccessKey: 'test-key' }
        });
        expect(bytes).toEqual(Buffer.from('the bytes'));
    });

    test('a failed download is a PublishError naming the file and status', async () => {
        await expect(store(fetchReturns(500)).download('hero.jpg')).rejects.toThrow(PublishError);
        await expect(store(fetchReturns(500)).download('hero.jpg')).rejects.toThrow(/hero\.jpg.*HTTP 500/);
    });
});
