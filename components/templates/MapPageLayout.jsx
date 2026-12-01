import Link from "next/link";
import styles from './MapPageLayout.module.scss'
import SkipLink, { CONTENT_ID } from "@/components/navigation/SkipLink";

export default function MapPageLayout(props) {
    return (
        <div className={styles.mappage}>
            <SkipLink/>
            <header className={styles.header}>
                <h1 className={styles.titleBanner}>
                    <Link href={'/'}>raser . io</Link>
                </h1>
            </header>
            <main id={CONTENT_ID} tabIndex={-1} className={styles.content}>
                {props.children}
            </main>
        </div>
    )
}
