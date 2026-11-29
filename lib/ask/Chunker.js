// ABOUTME: Turns a blog post's HTML into paragraphs, then packs them into overlapping passages for embedding.
// ABOUTME: Each passage carries a title/date header and a sha256 hash so unchanged text is never re-embedded.

import { createHash } from 'node:crypto';

export const MAX_CHUNK_CHARS = 1600;
export const MAX_OVERLAP_CHARS = 400;

const PARAGRAPH_BREAK = '\u0000';

const NAMED_ENTITIES = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    nbsp: ' ',
};

/** An out-of-range code point (which String.fromCodePoint rejects) stays as its original text. */
function codePointOr(original, code) {
    return Number.isInteger(code) && code >= 0 && code <= 0x10FFFF ? String.fromCodePoint(code) : original;
}

function decodeEntities(text) {
    return text
        .replace(/&#x([0-9a-f]+);/gi, (m, hex) => codePointOr(m, parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (m, dec) => codePointOr(m, parseInt(dec, 10)))
        .replace(/&(amp|lt|gt|quot|nbsp);/g, (_m, name) => NAMED_ENTITIES[name]);
}

export function htmlToParagraphs(html) {
    if (!html) return [];
    const marked = html
        .replace(/\r\n?/g, '\n')
        .replace(/\n[ \t]*\n\s*/g, PARAGRAPH_BREAK)
        .replace(/<\s*(?:p|br|li|h[1-6])\b[^>]*>/gi, PARAGRAPH_BREAK)
        .replace(/<\s*\/\s*(?:div|p|li|h[1-6])\s*>/gi, PARAGRAPH_BREAK)
        .replace(/<[^>]*>/g, '');
    return marked
        .split(PARAGRAPH_BREAK)
        .map((part) => decodeEntities(part).replace(/\s+/g, ' ').trim())
        .filter((part) => part.length > 0);
}

function hardSplit(text) {
    const pieces = [];
    for (let i = 0; i < text.length; i += MAX_CHUNK_CHARS) {
        pieces.push(text.slice(i, i + MAX_CHUNK_CHARS));
    }
    return pieces;
}

// Splits a paragraph that is too long into pieces of at most MAX_CHUNK_CHARS, preferring sentence ends.
function splitLongParagraph(paragraph) {
    const sentences = paragraph.split(/(?<=[.!?]) /).flatMap((s) => (s.length > MAX_CHUNK_CHARS ? hardSplit(s) : [s]));
    const pieces = [];
    let current = '';
    for (const sentence of sentences) {
        if (current && current.length + 1 + sentence.length > MAX_CHUNK_CHARS) {
            pieces.push(current);
            current = sentence;
        } else {
            current = current ? `${current} ${sentence}` : sentence;
        }
    }
    if (current) pieces.push(current);
    return pieces;
}

function packParagraphs(paragraphs) {
    const units = paragraphs.flatMap((p) => (p.length > MAX_CHUNK_CHARS ? splitLongParagraph(p) : [p]));
    const groups = [];
    let current = [];
    const length = (parts) => parts.join('\n\n').length;
    for (const unit of units) {
        if (current.length > 0 && length([...current, unit]) > MAX_CHUNK_CHARS) {
            groups.push(current);
            const last = current[current.length - 1];
            current = last.length <= MAX_OVERLAP_CHARS && length([last, unit]) <= MAX_CHUNK_CHARS ? [last] : [];
        }
        current.push(unit);
    }
    if (current.length > 0) groups.push(current);
    return groups;
}

export function chunkPost({ title, datePosted, intro, body }) {
    const paragraphs = [...htmlToParagraphs(intro), ...htmlToParagraphs(body)];
    const header = `${title} (${String(datePosted).slice(0, 10)})\n\n`;
    return packParagraphs(paragraphs).map((group, chunkIndex) => {
        const content = header + group.join('\n\n');
        return {
            chunkIndex,
            content,
            contentHash: createHash('sha256').update(content).digest('hex'),
        };
    });
}
