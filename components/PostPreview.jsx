import styles from '@/components/PostPreview.module.scss';
import PostTitle from '@/components/PostTitle';
import { PostedDate } from '@/components/frontpage/PostedDate';
import { EstimatedMinutesToRead } from '@/components/frontpage/EstimatedMinutesToRead';
import PreviewTitleImage from '@/components/frontpage/PreviewTitleImage';

/**
 * A next/previous post preview. Its title is its one link, stretched over the preview so all of it is clickable.
 */
export function PostPreview({ post, ...props }) {
    if (!post) return null;
    return (
        <div className={styles.post} data-testid="postPreview">
            <PreviewTitleImage post={post} className={styles.image} />
            <PostTitle post={post} as="h3" link linkClassName={styles.titleLink} className={styles.title} {...props} />
            <div className={styles.footer}>
                <div className={styles.date}>
                    <span><PostedDate post={post} /></span>
                    <span><EstimatedMinutesToRead post={post} /></span>
                </div>
            </div>
        </div>
    );
}
