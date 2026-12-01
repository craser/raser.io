// ABOUTME: Tests for PostTitle, the heading that renders a blog post title with a
// ABOUTME: one-time scramble animation when it scrolls into view.

import { render, screen } from "@testing-library/react";
import '@testing-library/jest-dom';
import PostTitle from "@/components/PostTitle";

const post = { entryId: 42, title: 'A Post About Coffee' };

describe('PostTitle', () => {

    test('Should render an h1 by default', () => {
        const result = render(<PostTitle post={post} />);
        expect(result.getByTestId('post-title').tagName).toBe('H1');
    });

    test('Should render the requested heading element', () => {
        const result = render(<PostTitle post={post} as="h3" />);
        expect(result.getByTestId('post-title').tagName).toBe('H3');
    });

    test('Should render the real title text before any animation', () => {
        const result = render(<PostTitle post={post} />);
        expect(result.getByTestId('scramble-text').textContent).toBe('A Post About Coffee');
    });

    test('Should carry the real title as aria-label', () => {
        const result = render(<PostTitle post={post} />);
        expect(result.getByTestId('post-title').getAttribute('aria-label')).toBe('A Post About Coffee');
    });

    test('Should apply the className', () => {
        const result = render(<PostTitle post={post} className="title" />);
        expect(result.getByTestId('post-title').className).toBe('title');
    });

    test('Should render an empty title for a post without one', () => {
        const result = render(<PostTitle post={{}} />);
        expect(result.getByTestId('scramble-text').textContent).toBe('');
    });

    describe('as a link to the post', () => {
        test('Should be unlinked by default', () => {
            render(<PostTitle post={post} />);
            expect(screen.queryByRole('link')).toBeNull();
        });

        test('Should put a link to the post inside the heading, named by the title alone', () => {
            render(<PostTitle post={post} as="h3" link linkClassName="titleLink" />);
            const link = screen.getByRole('link', { name: 'A Post About Coffee' });
            expect(screen.getByRole('heading', { level: 3 })).toContainElement(link);
            expect(link).toHaveAttribute('href', expect.stringContaining('42'));
            expect(link).toHaveClass('titleLink');
            expect(link).toContainElement(screen.getByTestId('scramble-text'));
        });
    });
});
