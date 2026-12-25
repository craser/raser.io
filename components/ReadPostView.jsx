// ABOUTME: Shows one post, optionally with links to the posts before and after it.
// ABOUTME: A page where the post is the main content asks for its title image to be fetched first, and may set
// ABOUTME: something beside the post (`aside`), which comes between the post and the next/prev links.

import { Post } from "@/components/Post";
import NextPrevPostLinks from "@/components/NextPrevPostLinks";

export default function ReadPostView({ post, showBody, next, prev, showNextPrev, prioritizeTitleImage, titleAs, naturalTitleImage,
                                       viewableTitleImage, aside }) {
    return <>
        <Post post={post} showBody={showBody} prioritizeTitleImage={prioritizeTitleImage} titleAs={titleAs}
              naturalTitleImage={naturalTitleImage} viewableTitleImage={viewableTitleImage}/>
        {aside}
        {showNextPrev &&
            <NextPrevPostLinks nextPost={next} prevPost={prev}/>
        }
    </>;
}
