// ABOUTME: Tests for the naming of resized photo copies.
// ABOUTME: Covers which files and URLs have copies, where each copy is stored, and its URL.

import {
    hasResizedCopies, isResizable, RESIZED_WIDTHS, resizedCopyUrl, resizedFolder, resizedPath
} from '@/lib/images/ResizedCopies';

test('copies are made at four widths', () => {
    expect(RESIZED_WIDTHS).toEqual([384, 640, 1200, 1920]);
});

test.each(['a.jpg', 'a.JPG', 'a.jpeg', 'a.png', 'a.webp', '2_photo 1.JPG'])('%s is resizable', (name) => {
    expect(isResizable(name)).toBe(true);
});

test.each(['a.gif', 'a.svg', 'a.heic', 'a.gpx', 'a.pdf', 'maps/a.jpg', 'unknown'])('%s is not resizable', (name) => {
    expect(isResizable(name)).toBe(false);
});

test('each width has its own folder', () => {
    expect(resizedFolder(640)).toBe('resized/640');
});

test('a copy keeps the whole original name', () => {
    expect(resizedPath('2_photo 1.JPG', 640)).toBe('resized/640/2_photo 1.JPG.webp');
});

test.each([
    ['https://raserio.b-cdn.net/photo.jpg', true],
    ['https://raserio.b-cdn.net/2_photo 1.JPG', true],
    ['https://raserio.b-cdn.net/maps/ride.jpg', false],
    ['https://raserio.b-cdn.net/anim.gif', false],
    ['https://raserio.b-cdn.net/100%.jpg', false], // malformed escape
    ['http://raserio.b-cdn.net/photo.jpg', false],
    ['https://i.ytimg.com/vi/abc/hqdefault.jpg', false],
    ['https://i.ytimg.com/hqdefault.jpg', false],
    ['https://maps.googleapis.com/maps/api/staticmap?size=630x290', false],
    ['/img/gold-rush-desktop.jpg', false],
    [undefined, false],
    [null, false],
])('hasResizedCopies(%p) is %p', (src, expected) => {
    expect(hasResizedCopies(src)).toBe(expected);
});

test.each([
    ['a space', '2_photo 1.JPG', '2_photo%201.JPG'],
    ['an escaped space', '2_photo%201.JPG', '2_photo%201.JPG'],
    ['a comma, which would otherwise split a srcset', 'a,b.jpg', 'a%2Cb.jpg'],
])('the URL of a copy escapes %s', (_, name, escaped) => {
    expect(resizedCopyUrl({ src: `https://raserio.b-cdn.net/${name}`, width: 640 }))
        .toBe(`https://raserio.b-cdn.net/resized/640/${escaped}.webp`);
});
