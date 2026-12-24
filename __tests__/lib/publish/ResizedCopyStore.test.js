/**
 * ABOUTME: Tests for storing and removing the resized copies of a photo on the CDN.
 * ABOUTME: Injects a fake CDN; no network.
 *
 * @jest-environment node
 */

import sharp from 'sharp';
import PublishError from '@/lib/publish/PublishError';
import ResizedCopyStore from '@/lib/publish/ResizedCopyStore';

const PATHS = [
    'resized/384/a.jpg.webp',
    'resized/640/a.jpg.webp',
    'resized/1200/a.jpg.webp',
    'resized/1920/a.jpg.webp'
];

const fakeCdn = () => ({
    upload: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined)
});

describe('upload', () => {
    test('uploads a WebP copy at each width', async () => {
        const cdn = fakeCdn();
        const photo = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: '#336699' } })
            .jpeg()
            .toBuffer();

        await new ResizedCopyStore({ cdn }).upload('a.jpg', photo);

        expect(cdn.upload.mock.calls.map(([path, , type]) => [path, type]))
            .toEqual(PATHS.map((path) => [path, 'image/webp']));
        const widths = await Promise.all(cdn.upload.mock.calls.map(async ([, bytes]) => (await sharp(bytes).metadata()).width));
        expect(widths).toEqual([384, 640, 1200, 1920]);
    });

    test('uploads nothing when any copy cannot be made, naming the photo', async () => {
        const cdn = fakeCdn();
        const resize = jest.fn(async (bytes, width) => {
            if (width === 1920) {
                throw new Error('unsupported image format');
            }
            return bytes;
        });

        const promise = new ResizedCopyStore({ cdn, resize }).upload('a.jpg', Buffer.from('x'));

        await expect(promise).rejects.toThrow(PublishError);
        await expect(promise).rejects.toThrow(/a\.jpg.*unsupported image format/);
        expect(cdn.upload).not.toHaveBeenCalled();
    });

    test('does nothing for a file that is not resizable', async () => {
        const cdn = fakeCdn();

        await new ResizedCopyStore({ cdn }).upload('a.pdf', Buffer.from('x'));

        expect(cdn.upload).not.toHaveBeenCalled();
    });
});

describe('delete', () => {
    test('deletes the copy at each width', async () => {
        const cdn = fakeCdn();

        await new ResizedCopyStore({ cdn }).delete('a.jpg');

        expect(cdn.delete.mock.calls).toEqual(PATHS.map((path) => [path]));
    });

    test('does nothing for a file that is not resizable', async () => {
        const cdn = fakeCdn();

        await new ResizedCopyStore({ cdn }).delete('a.pdf');

        expect(cdn.delete).not.toHaveBeenCalled();
    });
});
