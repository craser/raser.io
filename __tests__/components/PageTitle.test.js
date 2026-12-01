// ABOUTME: Tests PageTitle, which sets the document <title> for a page: the page's own name, then the site name.
// ABOUTME: The home page passes no name and gets the site name alone.

import { render } from '@testing-library/react';
import '@testing-library/jest-dom';
import PageTitle, { pageTitle, SITE_NAME } from '@/components/PageTitle';

// next/head writes to the document head as a side effect; render its children inline instead.
jest.mock('next/head', () => ({
    __esModule: true,
    default: ({ children }) => <div data-testid="head">{children}</div>
}));

describe('pageTitle', () => {
    it('is the site name alone when the page has no name of its own', () => {
        expect(pageTitle()).toBe(SITE_NAME);
        expect(pageTitle('')).toBe(SITE_NAME);
    });

    it('puts the page name before the site name', () => {
        expect(pageTitle('Archive')).toBe(`Archive - ${SITE_NAME}`);
    });
});

describe('PageTitle', () => {
    it('renders a <title> in the document head', () => {
        const { getByTestId } = render(<PageTitle name="Archive"/>);
        expect(getByTestId('head').querySelector('title')).toHaveTextContent(`Archive - ${SITE_NAME}`);
    });

    it('renders the site name alone without a page name', () => {
        const { getByTestId } = render(<PageTitle/>);
        expect(getByTestId('head').querySelector('title').textContent).toBe(SITE_NAME);
    });
});
