// ABOUTME: "Skip to content": the first link on a page, so keyboard and screen-reader users can jump past the
// ABOUTME: site header straight to <main id="content">. It's out of sight until it has keyboard focus.
import styles from './SkipLink.module.scss';

/** The id of each page's <main>, which the skip link points at. */
export const CONTENT_ID = 'content';

export default function SkipLink() {
    return <a href={`#${CONTENT_ID}`} className={styles.skipLink}>Skip to content</a>;
}
