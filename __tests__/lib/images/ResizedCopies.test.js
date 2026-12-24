// ABOUTME: Tests for the naming of resized photo copies.
// ABOUTME: Covers which files are resizable and where each copy is stored.

import { isResizable, RESIZED_WIDTHS, resizedFolder, resizedPath } from '@/lib/images/ResizedCopies';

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
