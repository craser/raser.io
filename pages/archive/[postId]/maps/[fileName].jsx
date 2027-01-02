// ABOUTME: The interactive map of a GPX file attached to a post, statically generated with ISR: the file is read
// ABOUTME: from the CDN and profiled when the page is generated, and again once the revalidate interval passes.

import InteractiveTrackMap from "@/components/maps/InteractiveTrackMap";
import MapPageLayout from "@/components/templates/MapPageLayout";
import PageTitle from "@/components/PageTitle";
import PostRepository from "@/lib/data/PostRepository";
import SiteConfig from "@/lib/SiteConfig";
import { buildTrackMap, findGpxAttachment } from "@/lib/maps/TrackMap";
import { withPageFlags } from "@/lib/flags/pageFlags";

export default function TrackMapPage({ post, track, downloadUrl }) {
    return (
        <>
            <PageTitle name={`Map: ${post.title}`}/>
            <MapPageLayout>
                <InteractiveTrackMap post={post} track={track} downloadUrl={downloadUrl}/>
            </MapPageLayout>
        </>
    );
}

/**
 * Nothing is prerendered: each map is rendered on its first request ('blocking'), so the page never shows a
 * loading state.
 */
export async function getStaticPaths() {
    return { paths: [], fallback: 'blocking' };
}

/**
 * Only a GPX file attached to the post is read, so the page can't be pointed at anything else on the CDN. A missing
 * post, attachment or track revalidates too, so a file attached after someone requested its URL still appears.
 * Other errors are left to propagate: during revalidation Next.js then keeps serving the last good page.
 */
async function getPageStaticProps({ params }) {
    const config = new SiteConfig();
    const revalidate = config.getValue('staticGeneration.prerender.revalidateSeconds');
    const notFound = { notFound: true, revalidate };

    const post = await PostRepository.getInstance().getPostById(params.postId);
    const attachment = post && findGpxAttachment(post, params.fileName);
    if (!attachment) {
        return notFound;
    }

    const gpxUrl = config.getValue('maps.gpxSource', { fileName: attachment.fileName });
    const response = await fetch(gpxUrl);
    if (response.status === 404) {
        return notFound;
    }
    if (!response.ok) {
        throw new Error(`Unable to read ${gpxUrl}: ${response.status}`);
    }

    const track = buildTrackMap(await response.text(), config.getValue('maps.interactive'));
    if (!track) {
        return notFound;
    }

    return {
        props: {
            post: { entryId: post.entryId, title: post.title },
            track,
            downloadUrl: gpxUrl
        },
        revalidate
    };
}

export const getStaticProps = withPageFlags(getPageStaticProps);
