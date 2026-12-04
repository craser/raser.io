// ABOUTME: Small helpers for reading tags in post HTML with regular expressions, as the rest of the post HTML code does:
// ABOUTME: an attribute's value, and whether a table header cell is empty.

/**
 * The value of attribute `name` in an opening tag such as `<img src="a.jpg" alt=''>`, quoted either way or unquoted;
 * null when the tag doesn't have it.
 */
export function getAttribute(tag, name) {
    const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i'));
    return match ? (match[1] ?? match[2] ?? match[3]) : null;
}

/** Every `<th>…</th>` in html, with its opening tag and contents. */
export const TABLE_HEADER = /(<th\b[^>]*>)([\s\S]*?)<\/th\s*>/gi;

/** True when a table header's contents are only whitespace and &nbsp;: nothing to read out, no element such as an image. */
export function isEmptyCell(contents) {
    return contents.replace(/&nbsp;|&#160;|\s/gi, '') === '';
}
