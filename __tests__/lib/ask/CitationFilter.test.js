// ABOUTME: Tests the incremental citation-marker scanner: what it holds back, what it releases, and the ids it collects.
// ABOUTME: Covers split markers, false starts, unterminated markers and one-character deltas.

import CitationFilter from '@/lib/ask/CitationFilter';

describe('CitationFilter', () => {
    it('releases text before a marker split across deltas and collects the ids', () => {
        const f = new CitationFilter();
        expect(f.push('That summer I rode. [[sour')).toBe('That summer I rode. ');
        expect(f.push('ces: 3087, 3093]]')).toBe('');
        expect(f.end()).toBe('');
        expect(f.citedIds()).toEqual([3087, 3093]);
    });

    it('releases a lone bracket once it cannot be the marker', () => {
        const f = new CitationFilter();
        expect(f.push('a [')).toBe('a ');
        expect(f.push('b] c')).toBe('[b] c');
        expect(f.end()).toBe('');
        expect(f.citedIds()).toEqual([]);
    });

    it('releases a partial marker prefix at the end of the stream', () => {
        const f = new CitationFilter();
        expect(f.push('see [[sou')).toBe('see ');
        expect(f.end()).toBe('[[sou');
    });

    it('drops an unterminated marker', () => {
        const f = new CitationFilter();
        expect(f.push('Answer. [[sources: 12, 1')).toBe('Answer. ');
        expect(f.end()).toBe('');
        expect(f.citedIds()).toEqual([]);
    });

    it('is case-sensitive about the marker', () => {
        const f = new CitationFilter();
        expect(f.push('[[Sources: 5]]')).toBe('[[Sources: 5]]');
        expect(f.citedIds()).toEqual([]);
    });

    it('gives the same result when fed one character at a time', () => {
        const f = new CitationFilter();
        let shown = '';
        for (const ch of 'Hi [there]. [[sources: 7]]') {
            shown += f.push(ch);
        }
        shown += f.end();
        expect(shown).toBe('Hi [there]. ');
        expect(f.citedIds()).toEqual([7]);
    });

    it('ignores empty and non-numeric ids', () => {
        const f = new CitationFilter();
        f.push('x [[sources: ]]');
        expect(f.citedIds()).toEqual([]);
        f.push(' [[sources: 4, abc, 4]]');
        expect(f.citedIds()).toEqual([4]);
    });
});
