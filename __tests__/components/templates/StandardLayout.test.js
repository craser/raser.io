// ABOUTME: Tests StandardLayout's page frame: the site banner is the page's h1 unless the page has its own
// ABOUTME: (a post, a tag listing), when it's a plain link home; the content sits in <main>.

import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import StandardLayout from '@/components/templates/StandardLayout';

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

    it('puts the content in <main>', () => {
        render(<StandardLayout content={<p>content</p>}/>);
        expect(screen.getByRole('main')).toHaveTextContent('content');
    });
});
