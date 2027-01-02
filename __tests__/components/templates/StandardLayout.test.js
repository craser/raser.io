// ABOUTME: Tests StandardLayout's page frame: the site banner is the page's h1 unless the page has its own
// ABOUTME: (a post, a tag listing), when it's a plain link home; the content sits in <main>, which a
// ABOUTME: "Skip to content" link, the first thing Tab reaches, points at.

import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import '@testing-library/jest-dom';
import StandardLayout from '@/components/templates/StandardLayout';
import { SITE_HEADER_ID } from '@/components/templates/SiteHeaderId';

jest.mock('@/components/templates/SiteNavigationHeader', () => () => null);
jest.mock('@/components/search/Search', () => () => null);
jest.mock('@/components/ask/Ask', () => () => null);

describe('StandardLayout', () => {
    it('makes the site banner the h1 by default', () => {
        render(<StandardLayout content={<p>content</p>}/>);
        const heading = screen.getByRole('heading', { level: 1 });
        expect(heading).toHaveTextContent('DeathB4Decaf');
        expect(screen.getByRole('link', { name: 'DeathB4Decaf' })).toHaveAttribute('href', '/');
    });

    it('makes the site banner a plain link home when the page has its own h1', () => {
        render(<StandardLayout siteTitleIsHeading={false} content={<h1>Page heading</h1>}/>);
        expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Page heading');
        expect(screen.getByRole('link', { name: 'DeathB4Decaf' })).toHaveAttribute('href', '/');
    });

    it('gives the site header its id, so a page can tell how much of it the header covers', () => {
        render(<StandardLayout content={<p>content</p>}/>);
        expect(screen.getByTestId('site-banner').closest('header')).toHaveAttribute('id', SITE_HEADER_ID);
    });

    it('puts the content in <main>', () => {
        render(<StandardLayout content={<p>content</p>}/>);
        expect(screen.getByRole('main')).toHaveTextContent('content');
    });

    describe('the skip link', () => {
        it('is the first thing Tab reaches', async () => {
            render(<StandardLayout content={<a href="/somewhere">A content link</a>}/>);
            await userEvent.tab();
            expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveFocus();
        });

        it('points at <main>, which can take focus from it but isn\'t in the tab order', () => {
            render(<StandardLayout content={<p>content</p>}/>);
            const main = screen.getByRole('main');
            expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', `#${main.id}`);
            expect(main.id).toBe('content');
            expect(main).toHaveAttribute('tabindex', '-1');
        });
    });
});
