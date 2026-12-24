/**
 * ABOUTME: Tests for making a resized WebP copy of a photo.
 * ABOUTME: Uses real sharp on images created here.
 *
 * @jest-environment node
 */

import sharp from 'sharp';
import resizeImage from '@/lib/publish/resizeImage';

const jpeg = (width, height, metadata = null) => {
    const image = sharp({ create: { width, height, channels: 3, background: '#336699' } }).jpeg();
    return (metadata ? image.withMetadata(metadata) : image).toBuffer();
};

const describeImage = async (bytes) => {
    const { format, width, height } = await sharp(bytes).metadata();
    return { format, width, height };
};

test('shrinks a wide photo to the width, as WebP', async () => {
    const copy = await resizeImage(await jpeg(2000, 1000), 640);

    expect(await describeImage(copy)).toEqual({ format: 'webp', width: 640, height: 320 });
});

test('keeps a narrow photo at its own size', async () => {
    const copy = await resizeImage(await jpeg(300, 200), 640);

    expect(await describeImage(copy)).toEqual({ format: 'webp', width: 300, height: 200 });
});

test('applies the EXIF rotation', async () => {
    const copy = await resizeImage(await jpeg(200, 100, { orientation: 6 }), 640);

    expect(await describeImage(copy)).toEqual({ format: 'webp', width: 100, height: 200 });
});
