// ABOUTME: Tests SearchResults: a listbox of links to the matching posts, the selected one marked with aria-selected
// ABOUTME: and scrolled into view, and a status line that screen readers announce (match count, no matches, etc).

import { render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { userEvent } from '@testing-library/user-event';
import SearchResults, { RESULTS_ID, resultId } from '@/components/search/SearchResults';
import { useSearchContext } from '@/components/search/SearchProvider';

jest.mock('@/components/search/SearchProvider', () => ({
    useSearchContext: jest.fn(),
}));

const RESULTS = [
    { post: { entryId: 1, title: 'First', datePosted: '2024-06-22T12:00:00Z' }, text: 'lorem one' },
    { post: { entryId: 2, title: 'Second', datePosted: '2024-06-23T12:00:00Z' }, text: 'lorem two' },
];

let goToResult;

function mockSearchContext({ terms, selectedIndex = -1, results = RESULTS }) {
    goToResult = jest.fn();
    useSearchContext.mockReturnValue({
        minSearchTermLength: 3,
        getSearchTerms: () => terms,
        getSearchResults: () => results,
        getSelectedResult: () => selectedIndex,
        goToResult,
    });
}

describe('SearchResults', () => {
    let scrollIntoView;

    beforeEach(() => {
        scrollIntoView = jest.fn();
        Element.prototype.scrollIntoView = scrollIntoView;
    });

    afterEach(() => {
        delete Element.prototype.scrollIntoView;
    });

    describe('the results', () => {
        it('are a listbox named "Search results", with the id the search box points at', () => {
            mockSearchContext({ terms: 'lorem' });
            render(<SearchResults/>);
            const listbox = screen.getByRole('listbox', { name: 'Search results' });
            expect(listbox).toHaveAttribute('id', RESULTS_ID);
            expect(within(listbox).getAllByRole('option')).toHaveLength(2);
        });

        it('are links to the posts, named by title and date', () => {
            mockSearchContext({ terms: 'lorem' });
            render(<SearchResults/>);
            const [first, second] = screen.getAllByRole('option');
            expect(first).toHaveAttribute('href', '/archive/1');
            expect(second).toHaveAttribute('href', '/archive/2');
            expect(first).toHaveAccessibleName('First, 22-JUN-2024');
            expect(first).toHaveAttribute('id', resultId(0));
        });

        it('mark the selected one with aria-selected and scroll it into view', () => {
            mockSearchContext({ terms: 'lorem', selectedIndex: -1 });
            const { rerender } = render(<SearchResults/>);
            mockSearchContext({ terms: 'lorem', selectedIndex: 1 });
            rerender(<SearchResults/>);

            const [first, second] = screen.getAllByRole('option');
            expect(second).toHaveAttribute('aria-selected', 'true');
            expect(first).toHaveAttribute('aria-selected', 'false');
            expect(scrollIntoView).toHaveBeenCalledTimes(1);
            expect(scrollIntoView.mock.contexts[0]).toBe(second);
        });

        it('still scroll the selection into view after the terms change', () => {
            mockSearchContext({ terms: 'lorem', selectedIndex: 0 });
            const { rerender } = render(<SearchResults/>);
            mockSearchContext({ terms: 'lore', selectedIndex: 0 });
            rerender(<SearchResults/>);
            scrollIntoView.mockClear();

            mockSearchContext({ terms: 'lore', selectedIndex: 1 });
            rerender(<SearchResults/>);

            expect(scrollIntoView).toHaveBeenCalledTimes(1);
            expect(scrollIntoView.mock.contexts[0]).toBe(screen.getAllByRole('option')[1]);
        });

        it('go to the post through the search context when clicked', async () => {
            mockSearchContext({ terms: 'lorem' });
            render(<SearchResults/>);
            await userEvent.click(screen.getAllByRole('option')[1]);
            expect(goToResult).toHaveBeenCalledWith(1);
        });

        it('hide the [001/002] position indicator from screen readers, which hear the selected option instead', () => {
            mockSearchContext({ terms: 'lorem', selectedIndex: 0 });
            render(<SearchResults/>);
            expect(screen.getByText(/\[001\/002\]/)).toHaveAttribute('aria-hidden', 'true');
        });
    });

    describe('the status line', () => {
        it('announces how many posts match', () => {
            mockSearchContext({ terms: 'lorem' });
            render(<SearchResults/>);
            expect(screen.getByRole('status')).toHaveTextContent('2 matches');
        });

        it('says "1 match" for a single result', () => {
            mockSearchContext({ terms: 'lorem', results: RESULTS.slice(0, 1) });
            render(<SearchResults/>);
            expect(screen.getByRole('status')).toHaveTextContent('1 match');
        });

        it('announces when nothing matches', () => {
            mockSearchContext({ terms: 'zzzzz', results: [] });
            render(<SearchResults/>);
            expect(screen.getByRole('status')).toHaveTextContent('No matches found');
            expect(screen.queryByRole('listbox')).toBeNull();
        });

        it('says it is waiting for more of the query below the minimum length', () => {
            mockSearchContext({ terms: 'lo', results: [] });
            render(<SearchResults/>);
            expect(screen.getByRole('status')).toHaveTextContent('Scanning...');
        });

        it('says it is waiting for input before anything is typed', () => {
            mockSearchContext({ terms: '', results: [] });
            render(<SearchResults/>);
            expect(screen.getByRole('status')).toHaveTextContent('Awaiting input...');
        });
    });
});
