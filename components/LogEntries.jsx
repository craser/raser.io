// ABOUTME: Infinite-scrolling list of posts, newest first, optionally limited to one tag.
// ABOUTME: Reaching the list's bottom, or its "Load more posts" button, loads the next page; a status line says what loaded.
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import styles from './LogEntries.module.scss';
import LoadingSpinner from "@/components/LoadingSpinner";
import ReadPostView from "@/components/ReadPostView";
import PinnedPost from "@/components/PinnedPost";
import { useDataContext } from "@/components/api/DataProvider";
import { useAnalytics } from "@/components/analytics/AnalyticsProvider";

/** What the status line says once a page of `count` posts has loaded, and whether it was the last. */
function loadedMessage(count, isLastPage) {
    const loaded = count > 0 ? `${count} more ${count === 1 ? 'post' : 'posts'} loaded. ` : '';
    return `${loaded}${isLastPage ? 'No more posts.' : ''}`.trim();
}


/**
 * Lists posts newest first, loading another page each time the reader nears the bottom, or presses the "Load more
 * posts" button there. A status line tells screen readers when a page is loading and how many posts it added (#132).
 * A page shorter than pageSize is the last. A pinnedPost is shown first, and left out of the pages loaded after it.
 * Given a tag, lists only the posts carrying that tag. naturalTitleImages draws each post's title image full width at
 * its own shape, rather than cropped to the 3:2 box.
 */
export default function LogEntries({ initialPage = 0, pageSize, initialEntries, tag = null, pinnedPost = null,
                                       naturalTitleImages = false }) {
    // The pinned post leads the list, so the pages loaded must not repeat it.
    const excludeEntryId = pinnedPost?.entryId ?? null;
    const analytics = useAnalytics();
    const dataContext = useDataContext();
    const [entries, setEntries] = useState(initialEntries || []);
    const [isLoading, setIsLoading] = useState(false);
    const [hasMore, setHasMore] = useState(!initialEntries || initialEntries.length >= pageSize);
    const [status, setStatus] = useState('');
    const pageBottomRef = useRef();
    // Kept in refs so a re-created observer carries on from the right page.
    const nextPageRef = useRef(initialPage);
    const loadingRef = useRef(false);
    const hasMoreRef = useRef(hasMore);
    // The post to move keyboard focus to once it renders: the first of a page loaded from the button.
    const focusPostRef = useRef(null);
    const isCsr = `${typeof window}` !== 'undefined';

    useEffect(() => {
        analytics.firePageView('home');
    }, [analytics]);


    const loadPage = useCallback((pageNumber, focusFirstPost) => {
        console.log(`loading page ${pageNumber}`);
        const start = Date.now();
        setIsLoading(true);
        setStatus('Loading more posts…');
        const postDao = dataContext.getPostDao();
        const request = tag
            ? postDao.getEntriesByTag(tag, pageNumber, pageSize)
            : postDao.getEntries(pageNumber, pageSize, { excludeEntryId });
        return request
            .then(page => {
                const isLastPage = page.length < pageSize;
                hasMoreRef.current = !isLastPage;
                setHasMore(!isLastPage);
                focusPostRef.current = focusFirstPost ? page[0] || null : null;
                setEntries((entries) => [...entries, ...page]);
                setStatus(loadedMessage(page.length, isLastPage));
                setIsLoading(false);
                console.log(`fetched page ${pageNumber} in ${Date.now() - start}ms`);
            })
            .catch(e => {
                console.error(e);
                setStatus('');
                setIsLoading(false);
            });
    }, [setEntries, setIsLoading, dataContext, pageSize, tag, excludeEntryId]);

    /** Loads the next page, unless one is loading or there are no more. */
    const loadNextPage = useCallback((focusFirstPost = false) => {
        if (loadingRef.current || !hasMoreRef.current) {
            return;
        }
        loadingRef.current = true;
        loadPage(nextPageRef.current++, focusFirstPost).finally(() => loadingRef.current = false);
    }, [loadPage]);

    // The button gives way to the spinner while a page loads, then sits after the new posts, so take keyboard focus to
    // the first of them, its title link, once they've rendered.
    // Each post is an <article> in the list, in order, and its first link is its title. Earlier posts' text can link to
    // the same post, so it's found by its place in the list rather than by its address.
    useEffect(() => {
        const post = focusPostRef.current;
        if (post) {
            focusPostRef.current = null;
            const articles = pageBottomRef.current?.parentElement?.querySelectorAll(':scope > article') ?? [];
            articles[entries.indexOf(post)]?.querySelector('a')?.focus();
        }
    }, [entries]);

    useEffect(() => {
        if (!isCsr || !pageBottomRef.current || !hasMore) return;
        const observer = new IntersectionObserver((entries) => {
            if (entries.some(entry => entry.isIntersecting)) {
                loadNextPage(false);
            }
        }, { threshold: 0.5 });
        observer.observe(pageBottomRef.current);
        return () => observer.disconnect(); // cleanup
    }, [isCsr, loadNextPage, hasMore]);

    let bottom;
    if (isLoading) {
        // The status line says it's loading; the spinner only shows it.
        bottom = <div aria-hidden="true"><LoadingSpinner/></div>;
    } else if (hasMore) {
        bottom = <button type="button" className={styles.loadMore} onClick={() => loadNextPage(true)}>
            Load more posts
        </button>;
    } else {
        bottom = <span aria-hidden="true">• • •</span>;
    }

    return (
        <Fragment>
            {pinnedPost && <PinnedPost><ReadPostView post={pinnedPost} showNextPrev={false}
                                                          naturalTitleImage={naturalTitleImages}/></PinnedPost>}
            {entries.map(e => <ReadPostView key={e.entryId} post={e} showNextPrev={false}
                                            naturalTitleImage={naturalTitleImages}/>)}
            <div ref={pageBottomRef} className={styles.listingBottom} data-testid="listing-bottom">
                {bottom}
                <p role="status" className={styles.status}>{status}</p>
            </div>
        </Fragment>
    );
}
