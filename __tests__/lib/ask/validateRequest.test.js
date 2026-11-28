// ABOUTME: Tests for validateRequest: the question and history limits on the untrusted /api/rag/ask body.
// ABOUTME: Anything outside the limits, or of an unexpected type, is rejected rather than coerced.
import { validateRequest } from '@/lib/ask/validateRequest';

const bad = (body) => expect(validateRequest(body)).toEqual({ ok: false, error: expect.any(String) });

describe('validateRequest', () => {
    test('accepts a question and defaults history to empty', () => {
        expect(validateRequest({ question: 'Hello?' })).toEqual({ ok: true, question: 'Hello?', history: [] });
    });

    test('trims the question', () => {
        expect(validateRequest({ question: '  hi  ' }).question).toBe('hi');
    });

    test('rejects a non-object body', () => {
        bad(null);
        bad('q');
        bad([]);
    });

    test('rejects missing, non-string, empty and whitespace questions', () => {
        bad({});
        bad({ question: 5 });
        bad({ question: '' });
        bad({ question: '   ' });
    });

    test('limits the question to 500 characters after trimming', () => {
        expect(validateRequest({ question: ` ${'a'.repeat(500)} ` }).ok).toBe(true);
        bad({ question: 'a'.repeat(501) });
    });

    test('rejects history that is not an array, or has more than 2 items', () => {
        bad({ question: 'q', history: 'x' });
        bad({ question: 'q', history: {} });
        const item = { question: 'a', answer: 'b' };
        bad({ question: 'q', history: [item, item, item] });
        expect(validateRequest({ question: 'q', history: [item, item] }).ok).toBe(true);
    });

    test('limits history questions to 500 and answers to 2000 characters', () => {
        expect(validateRequest({ question: 'q', history: [{ question: 'a'.repeat(500), answer: 'b'.repeat(2000) }] }).ok).toBe(true);
        bad({ question: 'q', history: [{ question: 'a'.repeat(501), answer: 'b' }] });
        bad({ question: 'q', history: [{ question: 'a', answer: 'b'.repeat(2001) }] });
    });

    test('rejects history items with non-string or missing fields, or non-objects', () => {
        bad({ question: 'q', history: [{ question: 1, answer: 'b' }] });
        bad({ question: 'q', history: [{ question: 'a', answer: null }] });
        bad({ question: 'q', history: [{ question: 'a' }] });
        bad({ question: 'q', history: [null] });
        bad({ question: 'q', history: ['a'] });
        bad({ question: 'q', history: [['a', 'b']] });
    });

    test('returns history items with only the question and answer fields', () => {
        const result = validateRequest({ question: 'q', history: [{ question: 'a', answer: 'b', extra: 'x' }] });
        expect(result.history).toEqual([{ question: 'a', answer: 'b' }]);
    });
});
