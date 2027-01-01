// ABOUTME: The home page, statically generated with ISR: the newest posts are read from the
// ABOUTME: database at build time and re-read in the background once the revalidate interval passes.

import FrontLandingLayout from "@/components/templates/FrontLandingLayout";
import LatestPost from "@/components/frontpage/LatestPost";
import GithubActivity from "@/components/github/GithubActivity";
import PreviousPosts from "@/components/frontpage/PreviousPosts";
import PinnedPostSection from "@/components/frontpage/PinnedPostSection";
import PostRepository from "@/lib/data/PostRepository";
import SiteConfig from "@/lib/SiteConfig";
import PageTitle from "@/components/PageTitle";
import { arrangeFrontPage } from "@/lib/data/FrontPagePosts";
import { withPageFlags } from "@/lib/flags/pageFlags";

/** The latest post, plus the five shown under "Previously", plus one in case the pinned post is among them. */
const FRONT_PAGE_POSTS = 7;

export default function Home({ latestPost, recentPosts, pinnedPost = null }) {
    return (
        <>
            <PageTitle/>
            <FrontLandingLayout
                latest={<LatestPost initialPost={latestPost} />}
                github={<GithubActivity/>}
                pinned={<PinnedPostSection post={pinnedPost}/>}
                previous={<PreviousPosts initialPosts={recentPosts} />}
            />
        </>
    );
}

/**
 * Errors are left to propagate: during revalidation Next.js then keeps serving the
 * last good page rather than caching an empty one.
 */
async function getPageStaticProps() {
    const repository = PostRepository.getInstance();
    const [entries, pinnedPost] = await Promise.all([
        repository.getEntries(0, FRONT_PAGE_POSTS),
        repository.getPinnedPost()
    ]);
    return {
        props: arrangeFrontPage(entries, pinnedPost),
        revalidate: new SiteConfig().getValue('staticGeneration.prerender.revalidateSeconds')
    };
}

export const getStaticProps = withPageFlags(getPageStaticProps);
