// ABOUTME: Renders one post: title, meta info, title image, intro and either the body or a "continue" link to it.
// ABOUTME: Video thumbnails in the post HTML start their video when clicked.

import styles from './Post.module.scss';
import { PostLink } from "@/components/PostLink";
import PostMetaInfo from "@/components/PostMetaInfo";
import PostTitleImage from "@/components/PostTitleImage";
import PostTitle from "@/components/PostTitle";
import PostToHtml from "@/model/PostToHtml";
import { useEffect, useRef } from "react";
import { YouTubeFacade } from "@/lib/html/YouTubeFacade";
import { hasBody } from "@/lib/data/PostListings";
import { ChevronRight } from "lucide-react";

/**
 * @param titleAs the title's heading element: 'h2' in listings, 'h1' where the post is the page
 * @param naturalTitleImage true to draw the title image full width at its own shape, rather than cropped to the
 *                          3:2 box listings use to keep their cards even
 * @param viewableTitleImage true to open the title image large when it's clicked
 */
export const Post = ({ post, showBody, prioritizeTitleImage, titleAs = 'h2', naturalTitleImage,
                         viewableTitleImage }) => {
    const topRef = useRef(null);
    const postHtml = new PostToHtml(post);

    // A temporary fix for the problem of YouTube videos being hard-coded to 630px wide.
    useEffect(() => {
        let setPostWidth = () => {
            if (topRef.current) { // FIXME: band-aid to deal with use inside the edit view, where there's no topref.
                topRef.current.style.setProperty('--post-width', topRef.current.offsetWidth);
                topRef.current.querySelectorAll('iframe[title="YouTube video player"]').forEach((iframe) => {
                    const height = iframe.offsetHeight;
                    iframe.style.setProperty('--iframe-height', `${height}px`);
                });
            }
        };
        setPostWidth();
        window.addEventListener('resize', setPostWidth);
        return () => window.removeEventListener('resize', setPostWidth);
    }, [post, showBody]);


    return (
        // A post is a self-contained piece of the page, in a listing or on its own, so it's an <article>.
        <article ref={topRef} className={styles.entry} onClick={YouTubeFacade.playClicked}>
            <PostLink post={post}><PostTitle post={post} as={titleAs} className={styles.title}/></PostLink>
            <PostMetaInfo post={post}/>
            <PostTitleImage post={post} prioritize={prioritizeTitleImage}
                            viewable={viewableTitleImage} buttonClassName={styles.titleImageButton}
                            className={naturalTitleImage ? `titleimage ${styles.naturalTitleImage}` : undefined}/>
            <div dangerouslySetInnerHTML={{ __html: postHtml.getIntro() }}/>
            {(showBody)
                ? <div dangerouslySetInnerHTML={{ __html: postHtml.getBody() }}/>
                : null
            }
            {(!showBody && hasBody(post))
                ? <PostLink post={post} className={styles.continueLink} data-testid="post-continue">
                    continue <ChevronRight className={styles.continueIcon} aria-hidden="true"/>
                </PostLink>
                : null
            }
            {/* A decorative end mark; screen readers would read it as "bullet bullet bullet". */}
            <div className={styles.entryfooter} aria-hidden="true">
                • • •
            </div>
        </article>
    )
};
