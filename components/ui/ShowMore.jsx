// ABOUTME: Hides its children behind a "more" summary in a native <details> disclosure; the summary reads "less" when open.
// ABOUTME: The browser keeps closed content out of the tab order and the accessibility tree, and announces the state.
import styles from './ShowMore.module.scss';
import { useState } from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';

export default function ShowMore({ children }) {
    const [open, setOpen] = useState(false);
    const Chevron = open ? ChevronUp : ChevronDown;

    return (
        <details data-testid="show-more" className={styles.showMore} onToggle={(e) => setOpen(e.currentTarget.open)}>
            <summary className={styles.summary}>
                <span>{open ? 'less' : 'more'}</span>
                <Chevron aria-hidden="true"/>
            </summary>
            {children}
        </details>
    );
}
