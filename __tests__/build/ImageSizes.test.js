// ABOUTME: Checks which widths next.config.js lets Vercel resize a photo to.
// ABOUTME: Each width counts against a monthly quota, and a spent quota means full-size originals for everyone.

import { images } from '@/next.config';

const widths = [...(images.imageSizes ?? []), ...(images.deviceSizes ?? [])];

test('offers few widths, so the monthly quota covers more photos', () => {
    expect(widths.length).toBeGreaterThan(0);
    expect(widths.length).toBeLessThanOrEqual(4);
});

test('offers a small width for previews and thumbnails, and a large one for full-screen images', () => {
    expect(Math.min(...widths)).toBeLessThanOrEqual(400);
    expect(Math.max(...widths)).toBeGreaterThanOrEqual(1920);
});
