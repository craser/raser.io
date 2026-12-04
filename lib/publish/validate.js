// ABOUTME: Checks a post folder for every problem that can be found without the network.
// ABOUTME: Returns all problems at once so one run shows everything to fix.

import { findFolderReferences } from '@/lib/publish/linkRewriter';
import { getAttribute, isEmptyCell, TABLE_HEADER } from '@/lib/html/tags';

const DATE_POSTED = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/;
const VIA_FIELDS = ['url', 'title', 'text'];

/**
 * @param folder {{post: Object, intro: (string|null), body: string, files: Array<{path: string, name: string}>}}
 * @returns {Array<string>} problems; empty when the folder can be published
 */
export function validatePostFolder({ post, intro, body, files }) {
    const paths = new Set(files.map(file => file.path));
    return [
        ...checkPost(post, paths),
        ...checkAttachments(post.attachments, paths),
        ...(intro === null ? ['intro.html is missing.'] : []),
        ...checkUniqueNames(files),
        ...checkReferences('intro.html', intro, paths),
        ...checkReferences('body.html', body, paths)
    ];
}

/**
 * Accessibility problems in the folder's HTML that a reader of the post would meet: images without alt text, iframes
 * without a title and empty table headers (#133). They don't stop a publish, so they're kept apart from the problems.
 *
 * @param folder {{intro: (string|null), body: string}}
 * @returns {Array<string>} warnings; empty when there's nothing to warn about
 */
export function findAccessibilityWarnings({ intro, body }) {
    return [
        ...checkAccessibility('intro.html', intro),
        ...checkAccessibility('body.html', body)
    ];
}

function checkAccessibility(label, html) {
    if (!html) {
        return [];
    }
    const warnings = [];
    for (const [img] of html.matchAll(/<img\b[^>]*>/gi)) {
        if (getAttribute(img, 'alt') === null) {
            warnings.push(`${label}: ${describe('img', img)} has no alt; give it alt text, or alt="" if it's decorative.`);
        }
    }
    for (const [iframe] of html.matchAll(/<iframe\b[^>]*>/gi)) {
        if (!getAttribute(iframe, 'title')?.trim()) {
            warnings.push(`${label}: ${describe('iframe', iframe)} has no title; give it one saying what it shows.`);
        }
    }
    for (const [, , contents] of html.matchAll(TABLE_HEADER)) {
        if (isEmptyCell(contents)) {
            warnings.push(`${label}: a table has an empty <th>; give it text, or make it a <td> if it's an empty corner.`);
        }
    }
    return warnings;
}

/** A short form of a tag for a message, e.g. <img src="images/hero.jpg">. */
function describe(name, tag) {
    const src = getAttribute(tag, 'src');
    return src === null ? `<${name}>` : `<${name} src="${src}">`;
}

/**
 * True for "YYYY-MM-DD HH:MM" naming a moment that exists, so "2026-02-30 10:00" and "10:60" fail. Seconds are
 * optional ("HH:MM:SS"): new posts are dated to the minute, but a pulled older post keeps its exact time.
 */
function isRealDateTime(value) {
    if (typeof value !== 'string' || !DATE_POSTED.test(value)) {
        return false;
    }
    const [year, month, day, hour, minute, second = 0] = value.split(/[- :]/).map(Number);
    const date = new Date(year, month - 1, day, hour, minute, second);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
        && date.getHours() === hour && date.getMinutes() === minute && date.getSeconds() === second;
}

function checkPost(post, paths) {
    const errors = [];
    if (typeof post.title !== 'string' || post.title.trim() === '') {
        errors.push('post.json: "title" must be a non-empty string.');
    }
    if (post.datePosted != null && !isRealDateTime(post.datePosted)) {
        errors.push('post.json: "datePosted" must be null or "YYYY-MM-DD HH:MM" (seconds optional).');
    }
    if (post.entryId != null && !(Number.isInteger(post.entryId) && post.entryId > 0)) {
        errors.push('post.json: "entryId" must be null or a positive integer; the tool writes it after the first publish.');
    }
    if (post.titleImage != null && !(paths.has(post.titleImage) && post.titleImage.startsWith('images/'))) {
        errors.push(`post.json: "titleImage" ${JSON.stringify(post.titleImage)} must be a file in images/.`);
    }
    if (post.via != null) {
        if (typeof post.via !== 'object' || Array.isArray(post.via)) {
            errors.push('post.json: "via" must be an object.');
        } else {
            for (const field of VIA_FIELDS) {
                if (post.via[field] != null && typeof post.via[field] !== 'string') {
                    errors.push(`post.json: "via.${field}" must be a string or null.`);
                }
            }
        }
    }
    if (post.tags != null && !(Array.isArray(post.tags) && post.tags.every(tag => typeof tag === 'string' && tag.trim() !== ''))) {
        errors.push('post.json: "tags" must be an array of non-empty strings.');
    }
    if (post.pinned != null && typeof post.pinned !== 'boolean') {
        errors.push('post.json: "pinned" must be true, false or absent.');
    }
    return errors;
}

function checkAttachments(attachments, paths) {
    if (attachments == null) {
        return [];
    }
    if (!Array.isArray(attachments)) {
        return ['post.json: "attachments" must be an array.'];
    }
    const errors = [];
    const seen = new Set();
    attachments.forEach((attachment, index) => {
        const label = `post.json: attachments[${index}]`;
        if (attachment === null || typeof attachment !== 'object' || typeof attachment.path !== 'string') {
            errors.push(`${label} needs a "path" naming a file in images/ or docs/.`);
        } else if (!paths.has(attachment.path)) {
            errors.push(`${label} ${JSON.stringify(attachment.path)} is not a file in images/ or docs/.`);
        } else if (seen.has(attachment.path)) {
            errors.push(`${label} ${JSON.stringify(attachment.path)} is listed twice.`);
        } else {
            seen.add(attachment.path);
        }
    });
    return errors;
}

/** Files upload to the CDN under their name alone, so two files may not share one. */
function checkUniqueNames(files) {
    const pathsByName = new Map();
    for (const file of files) {
        pathsByName.set(file.name, [...(pathsByName.get(file.name) ?? []), file.path]);
    }
    return [...pathsByName.entries()]
        .filter(([, filePaths]) => filePaths.length > 1)
        .map(([name, filePaths]) => `"${name}" appears more than once (${filePaths.join(', ')}); files upload by name alone, so names must be unique.`);
}

function checkReferences(label, html, paths) {
    return findFolderReferences(html)
        .filter(reference => !paths.has(reference))
        .map(reference => `${label}: "${reference}" is not a file in the folder.`);
}
