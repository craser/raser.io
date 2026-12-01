// ABOUTME: The search results: a listbox of links to the matching posts, driven by the search box as a combobox,
// ABOUTME: under a status line (a live region) that tells screen readers how many posts match, or why none do.

import styles from './Search.module.scss'
import React, { useEffect, useRef } from "react";
import { useSearchContext } from "@/components/search/SearchProvider";
import ScrambleText from "@/components/search/ScrambleText";
import { getPostLink } from "@/lib/util/Links";

/** The results listbox's id; the search box points at it with aria-controls. */
export const RESULTS_ID = 'search-results';

/** Each result's id; the search box points at the selected one with aria-activedescendant. */
export function resultId(index) {
    return `search-result-${index}`;
}

/** Military style, e.g. 22-JUN-2024. */
function formatDate(datePosted) {
    const date = new Date(datePosted);
    const day = String(date.getDate()).padStart(2, '0');
    const month = date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
    return `${day}-${month}-${date.getFullYear()}`;
}

/** What the status line says, and whether it's the large placeholder shown in place of results. */
function status({ terms, results, minLength }) {
    if (terms.length === 0) {
        return { text: 'Awaiting input...', placeholder: true };
    } else if (terms.length < minLength) {
        return { text: 'Scanning...', placeholder: true };
    } else if (results.length === 0) {
        return { text: 'No matches found', placeholder: true };
    } else {
        return { text: `${results.length} ${results.length === 1 ? 'match' : 'matches'}`, placeholder: false };
    }
}

export default function SearchResults() {
    const searchContext = useSearchContext();
    const terms = searchContext.getSearchTerms();
    const results = searchContext.getSearchResults();
    const selectedIndex = searchContext.getSelectedResult();
    const listRef = useRef(null);
    const { text, placeholder } = status({ terms, results, minLength: searchContext.minSearchTermLength });

    useEffect(() => {
        if (selectedIndex >= 0) {
            listRef.current?.querySelector(`#${resultId(selectedIndex)}`)?.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
            });
        }
    }, [selectedIndex]);

    return (
        <div data-testid="search-results" className={styles.searchResults}>
            {/* Always rendered, so screen readers are already watching it when its text changes. */}
            <p role="status" data-testid="search-status" className={placeholder ? styles.emptySearchResult : styles.resultCount}>
                {placeholder ? <ScrambleText text={text} duration={800}/> : text}
            </p>
            {selectedIndex >= 0 && <SelectionIndicator selectedIndex={selectedIndex} numResults={results.length}/>}
            {results.length > 0 && (
                <ul ref={listRef} id={RESULTS_ID} role="listbox" aria-label="Search results" className={styles.resultList}>
                    {results.map(({ post, text }, i) => (
                        <li role="none" key={post.entryId}>
                            <SearchResult index={i} selected={i === selectedIndex} post={post} terms={terms} text={text}/>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

/** [002/005]: which result is selected. Screen readers hear the selected option itself instead. */
function SelectionIndicator({ selectedIndex, numResults }) {
    const padNum = (n) => String(n).padStart(3, '0');
    return (
        <div className={styles.selectionIndicator} aria-hidden="true">
            [{padNum(selectedIndex + 1)}/{padNum(numResults)}]
        </div>
    );
}

/**
 * One result: an option in the listbox, and a real link to the post, so it can also be opened in a new tab.
 * A plain click goes through the search context, which closes search and records the choice.
 */
function SearchResult({ index, selected, post, terms, text }) {
    const searchContext = useSearchContext();
    const date = formatDate(post.datePosted);

    function clicked(e) {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
            return; // let the browser open it in a new tab or window
        }
        e.preventDefault();
        searchContext.goToResult(index);
    }

    return (
        <a id={resultId(index)} role="option" aria-selected={selected} aria-label={`${post.title || ''}, ${date}`}
           href={getPostLink(post)} onClick={clicked}
           data-testclass="search-result" className={styles.searchResult}>
            <div className={styles.searchResultTitle}>
                <ScrambleText text={(post.title || '').toUpperCase()} duration={800}/>
            </div>
            <div className={styles.searchResultsMetaData}>
                <div className={styles.searchResultDate}>{date}</div>
                <SearchResultMatchedTerms terms={terms} text={text}/>
            </div>
        </a>
    );
}

export function SearchResultMatchedTerms({ terms, text }) {
    const tokens = terms.toLowerCase().split(/\s+/).filter(Boolean);
    const words = tokens.reduce((words, token) => {
        const re = new RegExp(`\\b${token}\\w*\\b`);
        const match = text.match(re);
        if (match) {
            words.add(match[0]);
        }
        return words;
    }, new Set());

    return (
        <div data-testclass="search-matched-terms" className={styles.searchResultMatchedTerms}>
            {[...words].map(((word, i) => (<span key={i} className={styles.searchResultTerm}>{word}</span>)))}
        </div>
    );
}
