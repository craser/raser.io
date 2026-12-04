// ABOUTME: Wraps a post card with a green left border and a vertical "Pinned post" label.
// ABOUTME: The label is real text in the DOM, rotated with CSS like the front page section titles.

import styles from './PinnedPost.module.scss';

export default function PinnedPost({ children }) {
    return (
        <div className={styles.pinnedPost} data-testid="pinned-post">
            <p className={styles.label}>Pinned post</p>
            <div className={styles.content}>
                {children}
            </div>
        </div>
    );
}
