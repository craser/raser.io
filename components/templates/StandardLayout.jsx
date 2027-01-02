import Link from "next/link";
import styles from './FrontLandingLayout.module.scss'
import SiteNavigationHeader from "@/components/templates/SiteNavigationHeader";
import Search from "@/components/search/Search";
import Ask from "@/components/ask/Ask";
import SkipLink, { CONTENT_ID } from "@/components/navigation/SkipLink";
import { SITE_HEADER_ID } from "@/components/templates/SiteHeaderId";
import { useEffect, useRef } from "react";
import { debounce, inIdle } from "@/lib/util/wrappers";

/**
 * The page frame: the site banner and navigation, the Search and Ask dialogs, and the page's content in <main>.
 *
 * The banner is the page's h1 unless the page has a heading of its own, e.g. a post's title; then it's a plain
 * link home, so each page has one h1, naming it.
 */
export default function StandardLayout({ content, siteTitleIsHeading = true }) {
    const Banner = siteTitleIsHeading ? 'h1' : 'p';
    const headerRef = useRef(null);
    
    /**
     * Shenanigans! Making the CSS styling sensitive to the scroll position!
     * Using two different threshholds here to avoid silly bouncing header
     * When the header shrinks, even when it's sticky, this affects the
     * window's calculations as to scroll position. So, if we start with a
     * 200px-high header, and scrollY is 150, and we then shrink the header
     * to 80px high, the window will re-calculate scrollY to be 30px.
     */
    useEffect(() => {
        const setStuck = () => {
            if (window.scrollY > 0) {
                headerRef.current?.classList.add(styles.stuck);
            } else {
                headerRef.current?.classList.remove(styles.stuck);
            }
        }
        const setScrollY = debounce(inIdle(setStuck), 100);
        window.addEventListener('scroll', setScrollY, true);
        return () => window.removeEventListener('scroll', setScrollY);
    }, []);
    
    
    return (
        <div className={styles.frontpage}>
            <SkipLink/>
            <header ref={headerRef} id={SITE_HEADER_ID} className={styles.header}>
                <Banner className={styles.titleBanner} data-testid="site-banner">
                    <Link href={'/'}>DeathB4Decaf</Link>
                </Banner>
                <SiteNavigationHeader styles={styles}/>
            </header>
            <Search/>
            <Ask/>
            {/* tabIndex -1: the skip link can move focus here, but Tab doesn't stop on it. */}
            <main id={CONTENT_ID} tabIndex={-1} className={styles.content}>
                {content}
            </main>
        </div>
    )
}
