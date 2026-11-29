// ABOUTME: Strips the trailing "[[sources: 1, 2]]" marker out of a streamed answer and collects the entry ids it names.
// ABOUTME: Incremental: holds back only text that could still turn into the marker, releasing the rest at once.

const MARKER = '[[sources:';
const CLOSE = ']]';

export default class CitationFilter {
    constructor() {
        this.pending = '';      // visible-mode text that might still become the marker
        this.capturing = false; // inside a marker, collecting its ids
        this.captured = '';
        this.ids = [];
    }

    /**
     * @param delta {string} the next piece of streamed text
     * @returns {string} the part of it that is safe to show now
     */
    push(delta) {
        let text = this.pending + delta;
        this.pending = '';
        let out = '';
        while (text.length > 0) {
            if (this.capturing) {
                this.captured += text;
                text = '';
                const close = this.captured.indexOf(CLOSE);
                if (close === -1) {
                    break;
                }
                text = this.captured.slice(close + CLOSE.length);
                this.readIds(this.captured.slice(0, close));
                this.captured = '';
                this.capturing = false;
                continue;
            }
            const at = text.indexOf(MARKER);
            if (at !== -1) {
                out += text.slice(0, at);
                this.capturing = true;
                text = text.slice(at + MARKER.length);
                continue;
            }
            const keep = heldBackLength(text);
            out += text.slice(0, text.length - keep);
            this.pending = text.slice(text.length - keep);
            text = '';
        }
        return out;
    }

    /**
     * @returns {string} any visible text still held back; an unterminated marker is dropped
     */
    end() {
        const out = this.pending;
        this.pending = '';
        this.capturing = false;
        this.captured = '';
        return out;
    }

    /**
     * @returns {number[]} entry ids from completed markers
     */
    citedIds() {
        return [...this.ids];
    }

    readIds(list) {
        for (const part of list.split(',')) {
            const id = Number(part.trim());
            if (/^\d+$/.test(part.trim()) && !this.ids.includes(id)) {
                this.ids.push(id);
            }
        }
    }
}

/** Length of the longest suffix of text that is a proper prefix of the marker. */
function heldBackLength(text) {
    for (let n = Math.min(MARKER.length - 1, text.length); n > 0; n--) {
        if (MARKER.startsWith(text.slice(text.length - n))) {
            return n;
        }
    }
    return 0;
}
