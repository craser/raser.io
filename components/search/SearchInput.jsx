// ABOUTME: Search input field with terminal-style placeholder and typeahead.
// ABOUTME: Handles keyboard navigation (arrows, Tab for completion, Enter to select) as a combobox over the results.

import styles from './Search.module.scss'
import React, { useEffect, useRef } from 'react';
import { useSearchContext } from "@/components/search/SearchProvider";
import { RESULTS_ID, resultId } from "@/components/search/SearchResults";

export default function SearchInput(props) {
    const searchContext = useSearchContext();
    const completion = searchContext.getCompletion();
    const searchTerms = searchContext.getSearchTerms();
    const hasResults = searchContext.getSearchResults().length > 0;
    const selectedIndex = searchContext.getSelectedResult();
    const inputRef = useRef(null);
    const onKeyUp = (e) => {
        e.preventDefault();
        setTimeout(() => searchContext.setSearchTerms(inputRef.current?.value || ''), 0);
    }

    const onKeyDown = (e) => {
        if (e.key === 'Tab' && !e.shiftKey && completion) {
            // Tab accepts the suggested completion. With none on offer, or with Shift, Tab moves focus as usual.
            e.preventDefault();
            inputRef.current.value += completion;
        } else if (e.key === 'n' && e.ctrlKey) {
            e.preventDefault();
            searchContext.selectNextResult();
        } else if (e.key === 'p' && e.ctrlKey) {
            e.preventDefault();
            searchContext.selectPrevResult();
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            searchContext.selectNextResult();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            searchContext.selectPrevResult();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            searchContext.goToResult();
        }
    }

    useEffect(() => {
        if (inputRef && inputRef.current) {
            inputRef.current.focus();
            inputRef.current.value = searchTerms;
        }
    }, []);

    return (
        <div className={styles.searchInput}>
            {/* A visual echo of the query with the suggested completion; the input itself holds the query. */}
            <div className={styles.typeAhead} aria-hidden="true">
                <span data-testid="search-existing-query" className={styles.existingQuery}>{searchTerms}</span>
                <span data-testid="search-completion" className={styles.suggestedCompletion}>{completion}</span>
            </div>
            <input type="search" data-testid="search-input" ref={inputRef} placeholder={'ENTER QUERY_'}
                   aria-label="Search posts" role="combobox" aria-autocomplete="list"
                   aria-controls={RESULTS_ID} aria-expanded={hasResults}
                   aria-activedescendant={hasResults && selectedIndex >= 0 ? resultId(selectedIndex) : undefined}
                   onKeyUp={onKeyUp} onKeyDown={onKeyDown} />
        </div>
    );
}
