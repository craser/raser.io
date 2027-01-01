// ABOUTME: The front page's "Pinned Post" section: the pinned post's title image, headline and whole intro.
// ABOUTME: Its footer links on to the rest of the post, when there is any.

import styles from '@/components/frontpage/PinnedPostSection.module.scss';
import PageSection from '@/components/frontpage/PageSection';
import PreviewTitleImage from '@/components/frontpage/PreviewTitleImage';
import PostTitle from '@/components/PostTitle';
import { PostedDate } from '@/components/frontpage/PostedDate';
import { EstimatedMinutesToRead } from '@/components/frontpage/EstimatedMinutesToRead';
import { PostLink } from '@/components/PostLink';
import PostToHtml from '@/model/PostToHtml';
import { hasBody } from '@/lib/data/PostListings';
import { YouTubeFacade } from '@/lib/html/YouTubeFacade';
import { ChevronRight, Pin } from 'lucide-react';

export default function PinnedPostSection({ post = null }) {
    if (!post) {
        return null;
    }

    return (
        <PageSection title="Pinned Post" highlighted BgIcon={Pin}>
            <div className={styles.post}>
                <PreviewTitleImage className={styles.image} post={post} />
                <PostTitle post={post} as="h3" link linkClassName={styles.titleLink} className={styles.title} />
                <div data-testid="pinned-post-section-date" className={styles.date}>
                    <span><PostedDate post={post} /></span>
                    <span><EstimatedMinutesToRead post={post} /></span>
                </div>
                <div data-testid="pinned-post-section-intro" className={styles.intro}
                     onClick={YouTubeFacade.playClicked}
                     dangerouslySetInnerHTML={{ __html: new PostToHtml(post).getIntro() }} />
                <div data-testid="pinned-post-section-footer" className={styles.footer}>
                    {hasBody(post) &&
                        <PostLink post={post} className={styles.link} data-testid="pinned-post-section-continue">
                            continue <ChevronRight className={styles.continueIcon} aria-hidden="true" />
                        </PostLink>
                    }
                </div>
            </div>
        </PageSection>
    );
}
