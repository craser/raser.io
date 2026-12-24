// ABOUTME: Names the resized WebP copies of photos kept on the CDN: which files get them and where they live.
// ABOUTME: The widths come from siteconfig.json.

const config = require('../../siteconfig.json');

export const RESIZED_WIDTHS = config.images.resizedWidths;

const RESIZABLE_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

/**
 * True for photos at the zone root. Files in folders, such as maps/, are served as they are.
 */
export function isResizable(name) {
    return !name.includes('/') && RESIZABLE_EXTENSIONS.test(name);
}

export function resizedFolder(width) {
    return `resized/${width}`;
}

export function resizedPath(name, width) {
    return `${resizedFolder(width)}/${name}.webp`;
}
