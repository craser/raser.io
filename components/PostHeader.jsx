import styles from '@/components/frontpage/PreviousPosts.module.scss';
import { PostLink } from '@/components/PostLink';
import PreviewTitleImage from '@/components/frontpage/PreviewTitleImage';
import PostTitle from '@/components/PostTitle';
import { PostBriefIntro } from '@/components/frontpage/PostBriefIntro';
import { PostedDate } from '@/components/frontpage/PostedDate';
import { EstimatedMinutesToRead } from '@/components/frontpage/EstimatedMinutesToRead';
import { ChevronRight } from 'lucide-react';
import { useId } from 'react';

/**
 * A post card under "Previously". The whole card is one link, so it's all clickable; the link is named by the
 * post's title alone, rather than by everything in the card.
 */
export function PostHeader({ post, ...props }) {
    const titleId = useId();
    return (
        <div className={styles.post}>
            <PostLink post={post} aria-labelledby={titleId}>
                <PreviewTitleImage className={styles.image} post={post} />
                <PostTitle post={post} as="h3" id={titleId} className={styles.title} {...props} />
                <PostBriefIntro className={styles.brief} post={post} maxLength={20} />
                <div className={styles.footer}>
                    <div className={styles.date}>
                        <span><PostedDate post={post} /></span>
                        <span><EstimatedMinutesToRead post={post} /></span>
                    </div>
                    {/* A visual cue only: screen readers already hear that the card is a link. */}
                    <div className={styles.link} aria-hidden="true">
                        <span>continue</span> <ChevronRight className={styles.continueIcon} />
                    </div>
                </div>
            </PostLink>
        </div>
    );
}
