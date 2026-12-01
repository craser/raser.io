import styles from '@/components/frontpage/PreviousPosts.module.scss';
import PreviewTitleImage from '@/components/frontpage/PreviewTitleImage';
import PostTitle from '@/components/PostTitle';
import { PostBriefIntro } from '@/components/frontpage/PostBriefIntro';
import { PostedDate } from '@/components/frontpage/PostedDate';
import { EstimatedMinutesToRead } from '@/components/frontpage/EstimatedMinutesToRead';
import { ChevronRight } from 'lucide-react';

/**
 * A post card under "Previously". Its title is its one link, stretched over the card so all of it is clickable; the
 * link's name is then all of its visible text, as WCAG 2.5.3 asks.
 */
export function PostHeader({ post, ...props }) {
    return (
        <div className={styles.post}>
            <PreviewTitleImage className={styles.image} post={post} />
            <PostTitle post={post} as="h3" link linkClassName={styles.titleLink} className={styles.title} {...props} />
            <PostBriefIntro className={styles.brief} post={post} maxLength={20} />
            <div className={styles.footer}>
                <div className={styles.date}>
                    <span><PostedDate post={post} /></span>
                    <span><EstimatedMinutesToRead post={post} /></span>
                </div>
                {/* A visual cue only: screen readers already hear the title is a link. */}
                <div className={styles.link} aria-hidden="true">
                    <span>continue</span> <ChevronRight className={styles.continueIcon} />
                </div>
            </div>
        </div>
    );
}
