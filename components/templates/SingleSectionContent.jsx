import styles from './SingleSectionContent.module.scss';

/**
 * @param wide true to let the content span a wide screen, for a layout of its own, instead of one 600px column
 * @param className added to the section, e.g. to lay out the content
 */
export default function SingleSectionContent({ content, wide = false, className }) {
    const classes = [styles.singleSectionContent, wide && styles.wide, className].filter(Boolean).join(' ');
    return (
        <section className={classes}>
            {content}
        </section>
    )
}
