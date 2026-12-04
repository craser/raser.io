// ABOUTME: Renders a post's intro and body as page-ready HTML, making relative href/src URLs root-relative.
// ABOUTME: YouTube embeds become click-to-play thumbnails, and untitled iframes and empty table headers are fixed for
// ABOUTME: screen readers. Components read post HTML here, not from raw fields.

/**
 * Renders a Post's content as HTML that's ready to drop into the page.
 *
 * Callers should get post HTML from here rather than reading the post's
 * fields directly, so they don't depend on how posts are stored.
 *
 * Relative URLs (e.g. href="archive/2692") are made root-relative
 * (href="/archive/2692"), because otherwise the browser resolves them
 * against whatever page the post happens to be shown on.
 *
 * YouTube iframes become click-to-play thumbnails (see YouTubeFacade), so a
 * post with a video doesn't load YouTube's player until someone wants to watch.
 *
 * Older posts predate the publish tool's accessibility warnings (#133), so two problems are fixed as they render:
 * an iframe without a title is titled by the site it embeds, and an empty table header, such as a table's top-left
 * corner, becomes an ordinary cell.
 */
import { YouTubeFacade } from "@/lib/html/YouTubeFacade";
import { getAttribute, isEmptyCell, TABLE_HEADER } from "@/lib/html/tags";

export default class PostToHtml {
    // Matches an href or src attribute value, quoted with either ' or ".
    static #URL_ATTR = /(\s(?:href|src)\s*=\s*)(["'])(.*?)\2/gi;

    // URLs that already resolve the same from every page: a scheme
    // (https:, mailto:, data:...), root- or protocol-relative, a fragment,
    // or a query string.
    static #NOT_RELATIVE = /^(?:[a-z][a-z0-9+.-]*:|\/|#|\?)/i;

    #post;

    constructor(post) {
        this.#post = post;
    }

    getIntro() {
        return PostToHtml.#normalize(this.#post.intro);
    }

    getBody() {
        return PostToHtml.#normalize(this.#post.body);
    }

    static #normalize(html) {
        if (!html) {
            return html;
        }
        const rooted = html.replace(PostToHtml.#URL_ATTR, (attr, prefix, quote, url) => {
            return (url && !PostToHtml.#NOT_RELATIVE.test(url))
                ? `${prefix}${quote}/${url}${quote}`
                : attr;
        });
        return PostToHtml.#fixEmptyHeaders(PostToHtml.#titleIframes(YouTubeFacade.replaceEmbeds(rooted)));
    }

    static #titleIframes(html) {
        return html.replace(/<iframe\b[^>]*>/gi, (iframe) => {
            if (getAttribute(iframe, 'title')?.trim()) {
                return iframe;
            }
            const host = (getAttribute(iframe, 'src') ?? '').match(/^(?:https?:)?\/\/(?:www\.)?([^/:?#]+)/i)?.[1];
            const title = host ? `Embedded content from ${host}` : 'Embedded content';
            return iframe
                .replace(/\stitle\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+)/i, '')
                .replace(/^<iframe/i, `<iframe title="${title}"`);
        });
    }

    static #fixEmptyHeaders(html) {
        return html.replace(TABLE_HEADER, (cell, open, contents) => isEmptyCell(contents)
            ? `${open.replace(/^<th/i, '<td')}${contents}</td>`
            : cell);
    }
}
