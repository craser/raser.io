// ABOUTME: Turns a published post, as PostRepository reads it, back into a post folder's contents for `--pull`.
// ABOUTME: Also lists what republishing that folder would change, since older posts don't always survive the trip.

import { cdnUrl } from '@/lib/publish/linkRewriter';

/** blog_entries.image_file_type as PostRepository names it, from the number the publisher writes. */
const IMAGE_FILE_TYPE_NAMES = { 0: 'map', 1: 'image', 2: 'document' };

/**
 * @param post {Object} a post as PostRepository#getPostById returns it
 * @param options.pinned {boolean} the post's blog_entries.pinned flag
 * @param options.cdnBaseUrl {string} where the post's files live
 * @param options.missing {Set<string>} names of files that could not be downloaded; left out, their links kept on the CDN
 * @returns {{post: Object, intro: string, body: string, files: Array<{path: string, name: string, url: string}>, warnings: Array<string>}}
 */
export function buildPulledFolder(post, { pinned, cdnBaseUrl, missing = new Set() }) {
    const warnings = [];
    const attachmentsByName = new Map();
    for (const attachment of post.attachments ?? []) {
        if (attachmentsByName.has(attachment.fileName)) {
            warnings.push(`${attachment.fileName} is attached twice; the folder has it once.`);
        } else {
            attachmentsByName.set(attachment.fileName, attachment);
        }
    }

    const titleImage = post.imageFileName && !missing.has(post.imageFileName) ? post.imageFileName : null;
    const files = [];
    const attachments = [];
    for (const attachment of attachmentsByName.values()) {
        if (missing.has(attachment.fileName)) {
            continue;
        }
        const filePath = folderPath(attachment.fileName, attachment.fileType, attachment.fileName === titleImage);
        files.push(fileEntry(filePath, attachment.fileName, cdnBaseUrl));
        attachments.push({
            path: filePath,
            title: attachment.title ?? attachment.fileName,
            description: attachment.description ?? null,
            gallery: attachment.isGalleryImage === 'true' || attachment.isGalleryImage === true
        });
    }
    if (titleImage && !attachmentsByName.has(titleImage)) {
        files.push(fileEntry(`images/${titleImage}`, titleImage, cdnBaseUrl));
    }

    const localPaths = new Map(files.map(file => [file.name, file.path]));
    return {
        post: {
            title: post.title,
            datePosted: postedDate(post.datePosted),
            titleImage: titleImage ? localPaths.get(titleImage) : null,
            via: { url: post.viaUrl ?? null, title: post.viaTitle ?? null, text: post.viaText ?? null },
            tags: [...(post.tags ?? [])],
            pinned: Boolean(pinned),
            attachments,
            entryId: post.entryId
        },
        intro: localizeLinks(post.intro ?? '', localPaths, cdnBaseUrl),
        body: localizeLinks(post.body ?? '', localPaths, cdnBaseUrl),
        files,
        warnings
    };
}

/** A folder name from the post's title: lower case, words joined by dashes. */
export function folderNameFor({ title, entryId }) {
    const slug = (title ?? '')
        .normalize('NFKD')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60)
        .replace(/-+$/, '');
    return slug || `entry-${entryId}`;
}

/**
 * What republishing the pulled folder would change about the post, as readable lines. Empty when a republish
 * would write the post back as it is (apart from lastUpdated, which every publish sets).
 *
 * @param original {Object} the post as PostRepository read it
 * @param pinned {boolean} its pinned flag
 * @param record {Object} what buildPostRecord makes of the pulled folder
 */
export function roundTripDifferences(original, pinned, record) {
    const differences = [];
    const compare = (label, before, after) => {
        if (before !== after) {
            differences.push(`${label}: ${show(before)} would become ${show(after)}`);
        }
    };

    compare('title', original.title, record.title);
    if (normalizeHtml(original.intro) !== normalizeHtml(record.intro)) {
        differences.push('intro.html: the stored HTML would change');
    }
    if (normalizeHtml(original.body) !== normalizeHtml(record.body)) {
        differences.push('body.html: the stored HTML would change');
    }
    compare('datePosted', (original.datePosted ?? '').slice(0, 19), record.datePosted);
    compare('titleImage', original.imageFileName ?? null, record.imageFileName);
    if (original.imageFileName && record.imageFileName) {
        compare('titleImage type', original.imageFileType, IMAGE_FILE_TYPE_NAMES[record.imageFileType] ?? record.imageFileType);
    }
    compare('via.url', original.viaUrl ?? null, record.viaUrl);
    compare('via.title', original.viaTitle ?? null, record.viaTitle);
    compare('via.text', original.viaText ?? null, record.viaText);
    compare('tags', [...new Set(original.tags ?? [])].sort().join(', '), [...record.tags].sort().join(', '));
    compare('pinned', Boolean(pinned), record.pinned);
    differences.push(...attachmentDifferences(original.attachments ?? [], record.attachments));
    return differences;
}

function attachmentDifferences(before, after) {
    const differences = [];
    const beforeByName = new Map(before.map(attachment => [attachment.fileName, attachment]));
    const afterByName = new Map(after.map(attachment => [attachment.fileName, attachment]));
    for (const name of beforeByName.keys()) {
        if (!afterByName.has(name)) {
            differences.push(`attachments: ${name} would be removed`);
        }
    }
    for (const [name, next] of afterByName) {
        const previous = beforeByName.get(name);
        if (!previous) {
            differences.push(`attachments: ${name} would be added`);
            continue;
        }
        const fields = [
            ['type', previous.fileType, next.fileType],
            ['title', previous.title ?? name, next.title],
            ['description', previous.description ?? null, next.description],
            ['gallery', previous.isGalleryImage === 'true' || previous.isGalleryImage === true, next.isGallery]
        ];
        for (const [field, was, will] of fields) {
            if (was !== will) {
                differences.push(`attachments: ${name} ${field} ${show(was)} would become ${show(will)}`);
            }
        }
    }
    return differences;
}

/** Where a file goes in the folder: the title image always in images/ (the publisher requires it), otherwise by type. */
function folderPath(name, fileType, isTitleImage) {
    return isTitleImage || fileType !== 'document' ? `images/${name}` : `docs/${name}`;
}

function fileEntry(filePath, name, cdnBaseUrl) {
    return { path: filePath, name, url: cdnUrl(cdnBaseUrl, name) };
}

/** Replaces src/href values naming one of the folder's files on the CDN, encoded or not, with its folder path. */
function localizeLinks(html, localPaths, cdnBaseUrl) {
    const byUrl = new Map();
    for (const [name, localPath] of localPaths) {
        byUrl.set(cdnUrl(cdnBaseUrl, name), localPath);
        byUrl.set(`${cdnBaseUrl}/${name}`, localPath);
    }
    return html.replace(/\b(src|href)(\s*=\s*)(["'])(.*?)\3/gi, (whole, attribute, equals, quote, value) => {
        const localPath = byUrl.get(value);
        return localPath ? `${attribute}${equals}${quote}${localPath}${quote}` : whole;
    });
}

/** "YYYY-MM-DD HH:MM", with ":SS" only when the seconds aren't zero, so an older post's exact time survives. */
function postedDate(datePosted) {
    if (!datePosted) {
        return null;
    }
    const seconds = datePosted.slice(16, 19);
    return seconds === ':00' || seconds === '' ? datePosted.slice(0, 16) : datePosted.slice(0, 19);
}

/** The publisher stores an empty body as null; treat the two alike. */
function normalizeHtml(html) {
    return html && html.trim() !== '' ? html : null;
}

function show(value) {
    return typeof value === 'string' ? value : JSON.stringify(value);
}
