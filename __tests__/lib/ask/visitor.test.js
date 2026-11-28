// ABOUTME: Tests for visitorHash: a salted HMAC of the client IP, so a raw IP is never stored or logged.
// ABOUTME: Covers x-forwarded-for / x-real-ip precedence, stability, salt dependence and IP secrecy.
import { visitorHash } from '@/lib/ask/visitor';

const headers = (init) => new Headers(init);

describe('visitorHash', () => {
    test('is stable for the same IP and salt', () => {
        expect(visitorHash(headers({ 'x-forwarded-for': '1.2.3.4' }), 's')).toBe(visitorHash(headers({ 'x-forwarded-for': '1.2.3.4' }), 's'));
    });

    test('differs by salt', () => {
        expect(visitorHash(headers({ 'x-forwarded-for': '1.2.3.4' }), 'a')).not.toBe(visitorHash(headers({ 'x-forwarded-for': '1.2.3.4' }), 'b'));
    });

    test('uses the first x-forwarded-for entry', () => {
        expect(visitorHash(headers({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1' }), 's')).toBe(visitorHash(headers({ 'x-forwarded-for': '1.2.3.4' }), 's'));
    });

    test('falls back to x-real-ip, then to unknown', () => {
        expect(visitorHash(headers({ 'x-real-ip': '5.6.7.8' }), 's')).toBe(visitorHash(headers({ 'x-forwarded-for': '5.6.7.8' }), 's'));
        expect(visitorHash(headers({}), 's')).toBe(visitorHash(headers({ 'x-real-ip': 'unknown' }), 's'));
    });

    test('never contains the IP', () => {
        const hash = visitorHash(headers({ 'x-forwarded-for': '1.2.3.4' }), 's');
        expect(hash).toMatch(/^[0-9a-f]{64}$/);
        expect(hash).not.toContain('1.2.3.4');
    });
});
