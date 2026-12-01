// ABOUTME: Sets the document <title> for a page: "<page name> - DeathB4Decaf", or the site name alone.
// ABOUTME: Screen readers announce the title when a page loads, and it labels tabs, bookmarks and history.
import Head from 'next/head';

export const SITE_NAME = 'DeathB4Decaf';

/** The page's own name, then the site name; the site name alone when the page has no name. */
export function pageTitle(name) {
    return name ? `${name} - ${SITE_NAME}` : SITE_NAME;
}

export default function PageTitle({ name }) {
    return (
        <Head>
            <title>{pageTitle(name)}</title>
        </Head>
    );
}
