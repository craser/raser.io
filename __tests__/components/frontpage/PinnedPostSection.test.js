// ABOUTME: Tests for PinnedPostSection, the front page section showing the pinned post with its whole intro.
// ABOUTME: Covers the card's order, title image and headline link, the intro and its videos, and the "continue" link.

import PinnedPostSection from '@/components/frontpage/PinnedPostSection';
import { getPostLink } from '@/lib/util/Links';
import { fireEvent, render } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@/components/frontpage/PageSection.module.scss', () => ({ highlighted: 'highlighted' }));
jest.mock('@/components/frontpage/PinnedPostSection.module.scss', () => ({ titleLink: 'titleLink' }));

jest.mock('lucide-react', () => ({
    ChevronRight: () => <span />,
    Pin: () => <span />
}));

const words = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');

const mockPost = {
    entryId: 3420,
    title: 'DUMMY_TITLE',
    intro: `<p>${words} <a href="https://example.com/x" data-testid="intro-link">x</a></p>`,
    body: 'DUMMY_BODY',
    imageFileName: null,
};

describe('PinnedPostSection', () => {
    it('renders nothing without a post', () => {
        expect(render(<PinnedPostSection />).container).toBeEmptyDOMElement();
    });

    it('renders a highlighted section titled "Pinned Post"', () => {
        const results = render(<PinnedPostSection post={mockPost} />);
        expect(results.getByTestId('page-section')).toHaveClass('highlighted');
        expect(results.getByTestId('page-section-title').textContent).toBe('Pinned Post');
    });

    it('styles the headline link as a plain title, not a body link', () => {
        const results = render(<PinnedPostSection post={mockPost} />);
        const link = results.getByTestId('post-title').querySelector('a');
        expect(link).toHaveClass('titleLink');
        expect(link.getAttribute('href')).toBe(getPostLink(mockPost));
    });

    it('shows the date and read time between the headline and the intro', () => {
        const results = render(<PinnedPostSection post={mockPost} />);
        const title = results.getByTestId('post-title');
        const date = results.getByTestId('pinned-post-section-date');
        const intro = results.getByTestId('pinned-post-section-intro');
        expect(title.compareDocumentPosition(date) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(date.compareDocumentPosition(intro) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('shows the whole intro as HTML', () => {
        const results = render(<PinnedPostSection post={mockPost} />);
        const intro = results.getByTestId('pinned-post-section-intro');
        expect(intro.querySelector('p')).not.toBeNull();
        words.split(' ').forEach((word) => expect(intro.textContent).toContain(word));
        expect(intro).toContainElement(results.getByTestId('intro-link'));
    });

    it('plays a video in the intro when its thumbnail is clicked', () => {
        const post = { ...mockPost, intro: '<p>x</p><iframe src="https://www.youtube.com/embed/abc123"></iframe>' };
        const results = render(<PinnedPostSection post={post} />);

        fireEvent.click(results.getByTestId('youtube-facade'));

        expect(results.queryByTestId('youtube-facade')).toBeNull();
        expect(results.getByTestId('youtube-embed').getAttribute('src')).toBe('https://www.youtube.com/embed/abc123?autoplay=1');
    });

    it('links to the post from the footer when it has a body', () => {
        const results = render(<PinnedPostSection post={mockPost} />);
        const link = results.getByTestId('pinned-post-section-continue');
        expect(results.getByTestId('pinned-post-section-footer')).toContainElement(link);
        expect(link.getAttribute('href')).toBe(getPostLink(mockPost));
    });

    it('shows "continue" for a listed post whose body was left out', () => {
        const results = render(<PinnedPostSection post={{ ...mockPost, body: null, hasBody: true }} />);
        expect(results.getByTestId('pinned-post-section-continue')).toBeInTheDocument();
    });

    it('has no continue link without a body', () => {
        const results = render(<PinnedPostSection post={{ ...mockPost, body: '' }} />);
        expect(results.queryByTestId('pinned-post-section-continue')).toBeNull();
        expect(results.getByTestId('pinned-post-section-footer')).toBeInTheDocument();
    });

    it('shows the title image taken from a YouTube video in the intro', () => {
        const post = { ...mockPost, intro: '<iframe src="https://www.youtube.com/embed/abc123"></iframe>' };
        const results = render(<PinnedPostSection post={post} />);
        expect(results.getByTestId('youtube-title-image').getAttribute('src')).toBe('https://i.ytimg.com/vi/abc123/hqdefault.jpg');
    });

    it('renders without a title image', () => {
        const results = render(<PinnedPostSection post={mockPost} />);
        expect(results.queryByTestId('youtube-title-image')).toBeNull();
        expect(results.queryByTestId('map-image')).toBeNull();
        expect(results.getByTestId('pinned-post-section-date')).toBeInTheDocument();
        expect(results.getByTestId('pinned-post-section-intro')).toBeInTheDocument();
    });
});
