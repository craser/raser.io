import styles from '@/components/PostPreview.module.scss';
import { PostLink } from '@/components/PostLink';
import PostTitle from '@/components/PostTitle';
import { PostedDate } from '@/components/frontpage/PostedDate';
import { EstimatedMinutesToRead } from '@/components/frontpage/EstimatedMinutesToRead';
import PreviewTitleImage from '@/components/frontpage/PreviewTitleImage';
import { useId } from 'react';

/**
 * A next/previous post preview. The whole preview is one link, named by the post's title alone.
 */
export function PostPreview({ post, ...props }) {
    const titleId = useId();
    if (!post) return null;
    return (
        <div className={styles.post} data-testid="postPreview">
            <PostLink post={post} aria-labelledby={titleId}>
                <PreviewTitleImage post={post} className={styles.image} />
                <PostTitle post={post} as="h3" id={titleId} className={styles.title} {...props} />
                <div className={styles.footer}>
                    <div className={styles.date}><PostedDate post={post} /> • <EstimatedMinutesToRead post={post} />
                    </div>
                </div>
            </PostLink>
        </div>
    );
}
