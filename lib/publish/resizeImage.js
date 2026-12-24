// ABOUTME: Makes a resized WebP copy of a photo, turned the way its EXIF orientation says.
// ABOUTME: A photo narrower than the requested width keeps its own size.

import sharp from 'sharp';

/**
 * @param bytes {Buffer} the original image
 * @param width {number} widest the copy may be, in pixels
 * @returns {Promise<Buffer>} the copy, as WebP
 */
export default function resizeImage(bytes, width) {
    return sharp(bytes)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 75 })
        .toBuffer();
}
