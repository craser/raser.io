// ABOUTME: Tests SearchInput's accessibility: a search box named "Search posts" that acts as a combobox for the results,
// ABOUTME: pointing screen readers at the results listbox and at the selected result as the arrow keys move.
// ABOUTME: Tab accepts the typeahead completion when there is one, and otherwise moves focus as usual.

import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import '@testing-library/jest-dom';
import SearchInput from '@/components/search/SearchInput';
import { RESULTS_ID, resultId } from '@/components/search/SearchResults';
import { useSearchContext } from '@/components/search/SearchProvider';

jest.mock('@/components/search/SearchProvider', () => ({
    useSearchContext: jest.fn(),
}));

function mockSearchContext({ terms = '', results = [], selectedIndex = -1, completion = '' } = {}) {
    useSearchContext.mockReturnValue({
        getCompletion: () => completion,
        getSearchTerms: () => terms,
        getSearchResults: () => results,
        getSelectedResult: () => selectedIndex,
        setSearchTerms: jest.fn(),
        selectNextResult: jest.fn(),
        selectPrevResult: jest.fn(),
        goToResult: jest.fn(),
    });
}

const RESULTS = [{ post: { entryId: 1 } }, { post: { entryId: 2 } }];

describe('SearchInput', () => {
    it('is a search box named "Search posts", acting as a combobox over a list', () => {
        mockSearchContext();
        render(<SearchInput/>);
        const input = screen.getByRole('combobox', { name: 'Search posts' });
        expect(input).toHaveAttribute('type', 'search');
        expect(input).toHaveAttribute('aria-autocomplete', 'list');
        expect(input).toHaveAttribute('aria-controls', RESULTS_ID);
    });

    it('is collapsed while there are no results, and expanded once there are', () => {
        mockSearchContext();
        const { rerender } = render(<SearchInput/>);
        expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');

        mockSearchContext({ terms: 'lorem', results: RESULTS });
        rerender(<SearchInput/>);
        expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'true');
    });

    it('points at the selected result, and at none when nothing is selected', () => {
        mockSearchContext({ terms: 'lorem', results: RESULTS, selectedIndex: -1 });
        const { rerender } = render(<SearchInput/>);
        expect(screen.getByRole('combobox')).not.toHaveAttribute('aria-activedescendant');

        mockSearchContext({ terms: 'lorem', results: RESULTS, selectedIndex: 1 });
        rerender(<SearchInput/>);
        expect(screen.getByRole('combobox')).toHaveAttribute('aria-activedescendant', resultId(1));
    });

    it('hides the typeahead echo of the query from screen readers', () => {
        mockSearchContext({ terms: 'lorem' });
        render(<SearchInput/>);
        expect(screen.getByTestId('search-existing-query').closest('[aria-hidden="true"]')).not.toBeNull();
    });

    describe('Tab', () => {
        // Something to tab to on either side of the search box.
        function renderBetweenButtons() {
            render(<><button>Before</button><SearchInput/><button>After</button></>);
            return screen.getByRole('combobox');
        }

        it('accepts the completion when there is one, keeping focus in the box', async () => {
            mockSearchContext({ terms: 'corn', completion: 'ering' });
            const input = renderBetweenButtons(); // starts holding the context's terms, "corn"
            await userEvent.tab();
            expect(input).toHaveValue('cornering');
            expect(input).toHaveFocus();
        });

        it('moves focus on when there is no completion', async () => {
            mockSearchContext({ completion: '' });
            const input = renderBetweenButtons();
            input.focus();
            await userEvent.tab();
            expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
            expect(input).toHaveValue('');
        });

        it('Shift+Tab always moves focus back, even with a completion on offer', async () => {
            mockSearchContext({ terms: 'corn', completion: 'ering' });
            const input = renderBetweenButtons(); // starts holding the context's terms, "corn"
            await userEvent.tab({ shift: true });
            expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus();
            expect(input).toHaveValue('corn');
        });
    });
});
