/**
 * ABOUTME: Tests for making the resized copies that photos already on the CDN are missing.
 * ABOUTME: Injects a fake CDN and copy store; no network.
 *
 * @jest-environment node
 */

import ResizedBackfill from '@/lib/publish/ResizedBackfill';

const WIDTHS = [384, 640, 1200, 1920];

/** A CDN with the given files at the root, and copies of each name in `copied` at the given widths. */
const fakeCdn = (names, copied = {}) => ({
    list: jest.fn(async (folder = '') => {
        if (!folder) {
            return new Map(names.map(name => [name, null]));
        }
        const width = Number(folder.replace('resized/', ''));
        return new Map(Object.entries(copied)
            .filter(([, widths]) => widths.includes(width))
            .map(([name]) => [`${name}.webp`, null]));
    }),
    download: jest.fn(async name => Buffer.from(name)),
    upload: jest.fn(),
    delete: jest.fn()
});

const fakeCopies = () => ({ upload: jest.fn().mockResolvedValue(undefined) });

const photoNames = count => Array.from({ length: count }, (_, i) => `photo${i}.jpg`);

const uploadedNames = copies => copies.upload.mock.calls.map(([name]) => name).sort();

const backfill = ({ cdn, resizedCopies = fakeCopies(), log = jest.fn() }) => new ResizedBackfill({ cdn, resizedCopies, log });

test('copies only the photos missing at least one width', async () => {
    const cdn = fakeCdn(
        ['done.jpg', 'partly.jpg', 'none.PNG', 'a.gpx', 'a.gif'],
        { 'done.jpg': WIDTHS, 'partly.jpg': [384, 640, 1200] }
    );
    const resizedCopies = fakeCopies();

    const result = await backfill({ cdn, resizedCopies }).run();

    expect(result).toEqual({ missing: 2, made: 2, failures: [] });
    expect(cdn.download.mock.calls.map(([name]) => name).sort()).toEqual(['none.PNG', 'partly.jpg']);
    expect(uploadedNames(resizedCopies)).toEqual(['none.PNG', 'partly.jpg']);
    expect(resizedCopies.upload).toHaveBeenCalledWith('partly.jpg', Buffer.from('partly.jpg'));
});

test('never writes to or deletes from the CDN itself', async () => {
    const cdn = fakeCdn(['a.jpg']);

    await backfill({ cdn }).run();

    expect(cdn.upload).not.toHaveBeenCalled();
    expect(cdn.delete).not.toHaveBeenCalled();
});

test('a dry run counts the photos without downloading or uploading', async () => {
    const cdn = fakeCdn(['a.jpg', 'b.jpg']);
    const resizedCopies = fakeCopies();

    const result = await backfill({ cdn, resizedCopies }).run({ dryRun: true });

    expect(result).toEqual({ missing: 2, made: 0, failures: [] });
    expect(cdn.download).not.toHaveBeenCalled();
    expect(resizedCopies.upload).not.toHaveBeenCalled();
});

test('carries on past a failed upload and reports it', async () => {
    const cdn = fakeCdn(['a.jpg', 'b.jpg', 'c.jpg']);
    const resizedCopies = fakeCopies();
    resizedCopies.upload.mockImplementation(async (name) => {
        if (name === 'b.jpg') {
            throw new Error('HTTP 500');
        }
    });

    const result = await backfill({ cdn, resizedCopies }).run();

    expect(result).toEqual({ missing: 3, made: 2, failures: ['b.jpg: HTTP 500'] });
    expect(uploadedNames(resizedCopies)).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
});

test('carries on past a failed download and reports it', async () => {
    const cdn = fakeCdn(['a.jpg', 'b.jpg']);
    cdn.download.mockImplementation(async (name) => {
        if (name === 'a.jpg') {
            throw new Error('HTTP 404');
        }
        return Buffer.from(name);
    });
    const resizedCopies = fakeCopies();

    const result = await backfill({ cdn, resizedCopies }).run();

    expect(result).toEqual({ missing: 2, made: 1, failures: ['a.jpg: HTTP 404'] });
    expect(uploadedNames(resizedCopies)).toEqual(['b.jpg']);
});

test('fails when the CDN cannot be listed', async () => {
    const cdn = fakeCdn(['a.jpg']);
    cdn.list.mockRejectedValue(new Error('listing failed'));

    await expect(backfill({ cdn }).run()).rejects.toThrow('listing failed');
});

test('works on no more than 4 photos at once', async () => {
    const cdn = fakeCdn(photoNames(10));
    let inProgress = 0;
    let most = 0;
    cdn.download.mockImplementation(async (name) => {
        inProgress += 1;
        most = Math.max(most, inProgress);
        return Buffer.from(name);
    });
    const resizedCopies = fakeCopies();
    resizedCopies.upload.mockImplementation(async () => {
        await new Promise(resolve => setImmediate(resolve));
        inProgress -= 1;
    });

    const result = await backfill({ cdn, resizedCopies }).run();

    expect(result.made).toBe(10);
    expect(most).toBe(4);
});

test('logs progress every 100 photos, counting failures', async () => {
    const cdn = fakeCdn(photoNames(250));
    const resizedCopies = fakeCopies();
    resizedCopies.upload.mockRejectedValueOnce(new Error('HTTP 500'));
    const log = jest.fn();

    await backfill({ cdn, resizedCopies, log }).run();

    expect(log.mock.calls).toEqual([['100 of 250'], ['200 of 250']]);
});
