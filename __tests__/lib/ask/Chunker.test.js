// ABOUTME: Tests that post HTML is split into paragraphs and packed into overlapping, hashed passages for embedding.
// ABOUTME: Covers entity decoding, paragraph breaks, size limits, overlap, sentence splitting and hash stability.

import { createHash } from 'node:crypto';
import { htmlToParagraphs, chunkPost } from '@/lib/ask/Chunker';

const HEADER = 'Santa Monica Mountains Challenge (2014-06-21)\n\n';

function post(overrides = {}) {
    return {
        entryId: 7,
        title: 'Santa Monica Mountains Challenge',
        datePosted: '2014-06-21 08:15:00.123456',
        intro: null,
        body: null,
        ...overrides,
    };
}

function paragraphOf(letter, length) {
    return letter.repeat(length);
}

describe('htmlToParagraphs', () => {
    it('breaks on unclosed <p>, strips tags, decodes entities and collapses whitespace', () => {
        expect(htmlToParagraphs('<p>\r\nOne\r\n<p>Two &amp; <b>three</b>&nbsp;x')).toEqual(['One', 'Two & three x']);
    });

    it('returns [] for null and empty input', () => {
        expect(htmlToParagraphs(null)).toEqual([]);
        expect(htmlToParagraphs('')).toEqual([]);
    });

    it.each([
        ['<br>', 'a<br>b'],
        ['<br/>', 'a<br/>b'],
        ['</div>', '<div>a</div><div>b</div>'],
        ['headings', 'a<h2>b</h2>'],
        ['<li>', '<ul><li>a<li>b</ul>'],
        ['blank lines', 'a\r\n\r\nb'],
    ])('breaks paragraphs on %s', (_name, html) => {
        expect(htmlToParagraphs(html)).toEqual(['a', 'b']);
    });

    it('does not break on a single newline inside a paragraph', () => {
        expect(htmlToParagraphs('one\r\ntwo')).toEqual(['one two']);
    });

    it('leaves an out-of-range numeric entity as its original text', () => {
        expect(htmlToParagraphs('a &#99999999; b &#xFFFFFFFF; c')).toEqual(['a &#99999999; b &#xFFFFFFFF; c']);
    });

    it('decodes the named and numeric entities', () => {
        expect(htmlToParagraphs('&lt;a&gt; &quot;q&quot; it&#39;s &#65;&#x42;')).toEqual(['<a> "q" it\'s AB']);
    });
});

describe('chunkPost', () => {
    it('makes one chunk with a title and date header for a short post', () => {
        const chunks = chunkPost(post({ intro: '<p>Hello there.', body: null }));
        expect(chunks).toHaveLength(1);
        expect(chunks[0].chunkIndex).toBe(0);
        expect(chunks[0].content.startsWith(HEADER)).toBe(true);
        expect(chunks[0].content).toBe(HEADER + 'Hello there.');
    });

    it('joins intro and body, intro first', () => {
        const [chunk] = chunkPost(post({ intro: '<p>Intro text', body: '<p>Body text' }));
        expect(chunk.content).toBe(HEADER + 'Intro text\n\nBody text');
    });

    it('returns [] when intro and body are empty', () => {
        expect(chunkPost(post({ intro: '', body: null }))).toEqual([]);
        expect(chunkPost(post({ intro: '  ', body: '<p> </p>' }))).toEqual([]);
    });

    it('keeps each chunk body within 1600 chars and numbers chunks from 0', () => {
        const body = 'ABCDEFGHIJ'.split('').map((l) => `<p>${paragraphOf(l, 500)}`).join('');
        const chunks = chunkPost(post({ body }));
        expect(chunks.length).toBeGreaterThan(1);
        chunks.forEach((chunk, i) => {
            expect(chunk.chunkIndex).toBe(i);
            expect(chunk.content.startsWith(HEADER)).toBe(true);
            expect(chunk.content.length - HEADER.length).toBeLessThanOrEqual(1600);
        });
    });

    it('starts each later chunk with the previous chunk\'s last paragraph when it is short enough to carry', () => {
        const body = 'ABCDEFGHIJ'.split('').map((l) => `<p>${paragraphOf(l, 350)}`).join('');
        const chunks = chunkPost(post({ body }));
        expect(chunks.length).toBeGreaterThan(1);
        for (let i = 1; i < chunks.length; i++) {
            const previousParagraphs = chunks[i - 1].content.slice(HEADER.length).split('\n\n');
            const lastOfPrevious = previousParagraphs[previousParagraphs.length - 1];
            expect(chunks[i].content.slice(HEADER.length).startsWith(lastOfPrevious + '\n\n')).toBe(true);
            expect(chunks[i].content.length - HEADER.length).toBeLessThanOrEqual(1600);
        }
        const all = chunks.map((c) => c.content).join('');
        'ABCDEFGHIJ'.split('').forEach((l) => expect(all).toContain(l));
    });

    it('does not carry a last paragraph longer than 400 chars', () => {
        const body = 'ABCDEFGHIJ'.split('').map((l) => `<p>${paragraphOf(l, 500)}`).join('');
        const chunks = chunkPost(post({ body }));
        for (let i = 1; i < chunks.length; i++) {
            const previousParagraphs = chunks[i - 1].content.slice(HEADER.length).split('\n\n');
            const lastOfPrevious = previousParagraphs[previousParagraphs.length - 1];
            expect(chunks[i].content.slice(HEADER.length).startsWith(lastOfPrevious)).toBe(false);
        }
    });

    it('splits a single 5000-char paragraph on sentence ends into pieces of at most 1600', () => {
        const sentence = 'This is a sentence of moderate length that goes on a bit. ';
        const text = sentence.repeat(Math.ceil(5000 / sentence.length)).slice(0, 5000).trim();
        const chunks = chunkPost(post({ body: `<p>${text}` }));
        expect(chunks.length).toBeGreaterThan(1);
        chunks.forEach((chunk) => {
            expect(chunk.content.length - HEADER.length).toBeLessThanOrEqual(1600);
        });
        // Pieces end at sentence boundaries, not mid-sentence.
        expect(chunks[0].content.endsWith('a bit.')).toBe(true);
    });

    it('hard-splits a sentence longer than 1600 chars', () => {
        const chunks = chunkPost(post({ body: `<p>${'x'.repeat(4000)}` }));
        expect(chunks.length).toBeGreaterThanOrEqual(3);
        chunks.forEach((chunk) => {
            expect(chunk.content.length - HEADER.length).toBeLessThanOrEqual(1600);
        });
        const xCount = chunks.reduce((n, c) => n + c.content.slice(HEADER.length).replace(/[^x]/g, '').length, 0);
        expect(xCount).toBe(4000);
    });

    it('hashes content with sha256 hex, stably, and differently for different text', () => {
        const [a] = chunkPost(post({ body: '<p>Same text' }));
        const [b] = chunkPost(post({ body: '<p>Same text' }));
        const [c] = chunkPost(post({ body: '<p>Other text' }));
        expect(a.contentHash).toBe(createHash('sha256').update(a.content).digest('hex'));
        expect(a.contentHash).toBe(b.contentHash);
        expect(a.contentHash).not.toBe(c.contentHash);
    });
});
