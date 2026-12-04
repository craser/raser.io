// ABOUTME: Verifies SiteNavigationHeader renders the search control and the High Contrast Mode toggle, and nothing else.
// ABOUTME: The userLogin flag is mocked ON so the nav is held to staying clean even if the flag is still live.
import '@testing-library/jest-dom';
import { render } from '@testing-library/react';
import SiteNavigationHeader from '@/components/templates/SiteNavigationHeader';
import FeatureFlagProvider from '@/components/flags/FeatureFlagProvider';

// userLogin deliberately ON. The nav must stay free of login controls regardless.
const ALL_ON = { navSearch: true, webRagChat: true, userLogin: true };

function renderNav(flags = ALL_ON) {
    return render(
        <FeatureFlagProvider flags={flags}>
            <SiteNavigationHeader/>
        </FeatureFlagProvider>
    );
}

// SearchButton reaches for the search context, which is not what this test is about.
jest.mock('@/components/search/SearchButton', () => {
    return function MockSearchButton() {
        return <div data-testid="mock-search-button"/>;
    };
});

jest.mock('@/components/ask/AskButton', () => {
    return function MockAskButton() {
        return <div data-testid="mock-ask-button"/>;
    };
});

jest.mock('@/components/theme/HighContrastToggle', () => {
    return function MockHighContrastToggle() {
        return <div data-testid="mock-high-contrast-toggle"/>;
    };
});

describe('SiteNavigationHeader', () => {
    it('renders the search control', () => {
        const { getByTestId } = renderNav();
        expect(getByTestId('mock-search-button')).toBeInTheDocument();
    });

    it('renders the High Contrast Mode toggle to the right of search', () => {
        const { getByTestId } = renderNav();
        const items = Array.from(getByTestId('site-nav').children);
        expect(items[2]).toContainElement(getByTestId('mock-high-contrast-toggle'));
        expect(items[0]).toContainElement(getByTestId('mock-search-button'));
    });

    it('renders the Ask button after search when webRagChat is on', () => {
        const { getByTestId } = renderNav();
        const items = Array.from(getByTestId('site-nav').children);
        expect(items[1]).toContainElement(getByTestId('mock-ask-button'));
    });

    it('renders no Ask button when webRagChat is off', () => {
        const { queryByTestId } = renderNav({ navSearch: true, webRagChat: false });
        expect(queryByTestId('mock-ask-button')).toBeNull();
    });

    it('still renders the High Contrast Mode toggle when search is off', () => {
        const { getByTestId, queryByTestId } = renderNav({ navSearch: false });
        expect(queryByTestId('mock-search-button')).toBeNull();
        expect(getByTestId('mock-high-contrast-toggle')).toBeInTheDocument();
    });

    it('renders no authentication controls, even with the userLogin flag on', () => {
        const { getByTestId } = renderNav();
        expect(getByTestId('site-nav').children.length).toBe(3);
    });
});
