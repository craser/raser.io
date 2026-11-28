// ABOUTME: Turns a request's client IP into the salted visitor key used for "Ask the Archive" limits.
// ABOUTME: HMAC-SHA256 hex of the IP, so a raw IP is never stored or logged.
import { createHmac } from 'node:crypto';

function clientIp(headers) {
    const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    return forwarded || headers.get('x-real-ip')?.trim() || 'unknown';
}

/**
 * @param headers {Headers}
 * @param salt {string}
 * @returns {string} 64 hex characters
 */
export function visitorHash(headers, salt) {
    return createHmac('sha256', salt).update(clientIp(headers)).digest('hex');
}
