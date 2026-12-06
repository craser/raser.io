// ABOUTME: The archive index, statically generated with ISR: the first page of posts is read from the database
// ABOUTME: when the page is generated, and LogEntries loads further pages in the browser as the reader scrolls.

import LogEntries from '../../components/LogEntries';
import StandardLayout from "../../components/templates/StandardLayout";
import SingleSectionContent from '@/components/templates/SingleSectionContent';
import PostRepository from "@/lib/data/PostRepository";
import SiteConfig from "@/lib/SiteConfig";
import { toListedPost } from "@/lib/data/PostListings";
import PageTitle from "@/components/PageTitle";
import { withPageFlags } from "@/lib/flags/pageFlags";

export default function Home({ initialEntries, pinnedPost = null }) {
    const pageSize = new SiteConfig().getValue('staticGeneration.prerender.archiveEntries');
    // The first page arrives prerendered, so LogEntries carries on from the second.
    return (
        <>
            <PageTitle name="Archive"/>
            <StandardLayout content={
                <SingleSectionContent content={
                    <LogEntries initialEntries={initialEntries} initialPage={1} pageSize={pageSize}
                                pinnedPost={pinnedPost} naturalTitleImages={true}/>
                }/>
            } />
        </>
    )
}

/**
 * Errors are left to propagate: during revalidation Next.js then keeps serving the
 * last good page rather than caching an empty one.
 */
async function getPageStaticProps() {
    const config = new SiteConfig();
    const pageSize = config.getValue('staticGeneration.prerender.archiveEntries');
    const repository = PostRepository.getInstance();
    // The pinned post leads the page, so the posts after it leave it out. Read in turn, so both
    // come from the same pin, and the client is told which post to leave out of later pages.
    const pinned = await repository.getPinnedPost();
    const posts = await repository.getEntries(0, pageSize, { excludeEntryId: pinned?.entryId ?? null });
    const initialEntries = posts.map(toListedPost);
    return {
        props: { initialEntries, pinnedPost: pinned ? toListedPost(pinned) : null },
        revalidate: config.getValue('staticGeneration.prerender.revalidateSeconds')
    };
}

export const getStaticProps = withPageFlags(getPageStaticProps);
