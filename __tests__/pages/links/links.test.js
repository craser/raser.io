// ABOUTME: Tests the /links page's structure: its links sit in <main> under a level-one heading (issue #121).

import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import LinkTree from '@/pages/links/index';

jest.mock('@/components/analytics/AnalyticsProvider', () => ({
    useAnalytics: () => ({ fire: jest.fn() }),
}));

jest.mock('lucide-react', () => ({
    File: (props) => <svg data-testid="icon" {...props}/>,
    Rss: (props) => <svg data-testid="icon" {...props}/>,
}));

jest.mock('next/head', () => ({
    __esModule: true,
    default: ({ children }) => <div data-testid="head">{children}</div>
}));

describe('Links page', () => {
    it('has an h1 naming the page', () => {
        render(<LinkTree/>);
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Links');
    });

    it('puts the links in <main>', () => {
        render(<LinkTree/>);
        expect(screen.getByRole('main')).toContainElement(screen.getByRole('link', { name: /LinkedIn/ }));
    });

    it('hides the decorative link icons from screen readers; each link is named by its text (#125)', () => {
        render(<LinkTree/>);
        const icons = screen.getAllByTestId('icon');
        expect(icons.length).toBeGreaterThan(0);
        icons.forEach(icon => expect(icon).toHaveAttribute('aria-hidden', 'true'));
        expect(screen.getByRole('link', { name: 'Resume' })).toBeInTheDocument();
    });

    it('names each link by its text alone: the site logos beside it have empty alt text (#129)', () => {
        render(<LinkTree/>);
        expect(screen.getByRole('link', { name: 'LinkedIn' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Threads' })).toBeInTheDocument();
        document.querySelectorAll('img').forEach(img => expect(img).toHaveAttribute('alt', ''));
    });
});
