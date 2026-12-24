// ABOUTME: Names the resized WebP copies of photos kept on the CDN: which files get them, where they live, and their URLs.
// ABOUTME: The widths and the CDN's address come from siteconfig.json.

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

/**
 * The file name of a photo on the CDN that has resized copies. Null for anything else, such as YouTube
 * thumbnails, Google map fallbacks and local files.
 */
function resizableName(src) {
    if (typeof src !== 'string') {
        return null;
    }
    try {
        const url = new URL(src);
        const name = decodeURIComponent(url.pathname.slice(1));
        return url.origin === new URL(config.images.postcard).origin && isResizable(name) ? name : null;
    }
    catch {
        return null; // relative paths, other non-URLs, and malformed escapes
    }
}

export function hasResizedCopies(src) {
    return resizableName(src) !== null;
}

/**
 * A next/image loader: the URL of the copy of src at the given width. Only for a src that hasResizedCopies.
 */
export function resizedCopyUrl({ src, width }) {
    // Escaping the whole name covers commas, which separate the entries of a srcset.
    const name = encodeURIComponent(resizableName(src));
    return `${new URL(src).origin}/${resizedPath(name, width)}`;
}
