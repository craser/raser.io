// ABOUTME: Tests MapPageLayout's page frame: the site's standard header, with its DeathB4Decaf banner as the h1 and
// ABOUTME: its navigation, and a "Skip to content" link first, pointing at the focusable <main> holding the map.

import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { userEvent } from '@testing-library/user-event';
import MapPageLayout from '@/components/templates/MapPageLayout';

jest.mock('@/components/search/Search', () => () => null);
jest.mock('@/components/ask/Ask', () => () => null);

describe('MapPageLayout', () => {
    it('has the site\'s standard header: the DeathB4Decaf banner, as the h1, linking home', () => {
        render(<MapPageLayout><p>map</p></MapPageLayout>);
        const banner = screen.getByTestId('site-banner');
        expect(banner.tagName).toBe('H1');
        expect(banner).toHaveTextContent(/^DeathB4Decaf$/);
        expect(banner.querySelector('a')).toHaveAttribute('href', '/');
    });

    it('has the site\'s navigation', () => {
        render(<MapPageLayout><p>map</p></MapPageLayout>);
        expect(screen.getByTestId('site-nav')).toBeInTheDocument();
    });

    it('puts the map in <main>', () => {
        render(<MapPageLayout><p data-testid="the-map">map</p></MapPageLayout>);
        expect(screen.getByRole('main')).toContainElement(screen.getByTestId('the-map'));
    });

    it('offers "Skip to content" as the first thing Tab reaches, pointing at <main>', async () => {
        render(<MapPageLayout><p>map</p></MapPageLayout>);
        await userEvent.tab();
        const skip = screen.getByRole('link', { name: 'Skip to content' });
        expect(skip).toHaveFocus();
        const main = screen.getByRole('main');
        expect(skip).toHaveAttribute('href', `#${main.id}`);
        expect(main).toHaveAttribute('tabindex', '-1');
    });
});
