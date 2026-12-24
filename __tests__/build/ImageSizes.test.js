// ABOUTME: Checks that next.config.js offers exactly the widths that photos have resized copies at.
// ABOUTME: Any other width would ask the CDN for a copy that doesn't exist, and load the full-size original instead.

import { images } from '@/next.config';
import siteConfig from '@/siteconfig.json';

test('offers the widths that have resized copies, and no others', () => {
    expect([...(images.imageSizes ?? []), ...(images.deviceSizes ?? [])]).toEqual(siteConfig.images.resizedWidths);
});

test('offers a small width for previews and thumbnails, and a large one for full-screen images', () => {
    const widths = siteConfig.images.resizedWidths;
    expect(Math.min(...widths)).toBeLessThanOrEqual(400);
    expect(Math.max(...widths)).toBeGreaterThanOrEqual(1920);
});
