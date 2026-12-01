import { PostHeader } from '@/components/PostHeader';
import { render } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@/components/frontpage/PreviousPosts.module.scss', () => ({}));

jest.mock('lucide-react', () => ({
    ChevronRight: () => <span>→</span>
}));

const mockYouTubePost = {
    entryId: 3420,
    title: 'DUMMY_TITLE',
    intro: '<iframe src="https://www.youtube.com/embed/abc123XYZ"></iframe>',
    body: 'DUMMY_BODY',
    imageFileName: null,
};

describe('PostHeader', () => {
    it('Should render the YouTube title image for a post with a YouTube embed and no title image', () => {
        const results = render(<PostHeader post={mockYouTubePost} />);
        const img = results.getByTestId('youtube-title-image');
        expect(img.getAttribute('src')).toBe('https://i.ytimg.com/vi/abc123XYZ/hqdefault.jpg');
    });

    it('titles the post with an h3, under its section heading', () => {
        const results = render(<PostHeader post={mockYouTubePost} />);
        expect(results.getByRole('heading', { level: 3, name: 'DUMMY_TITLE' })).toBeTruthy();
        expect(results.queryByRole('heading', { level: 1 })).toBeNull();
    });

    it('links the title alone, so the link\'s name is all of its visible text (#124, WCAG 2.5.3)', () => {
        const results = render(<PostHeader post={mockYouTubePost} />);
        const link = results.getByRole('link', { name: 'DUMMY_TITLE' });
        expect(results.getAllByRole('link')).toHaveLength(1);
        expect(results.getByRole('heading', { level: 3 })).toContainElement(link);
        expect(link).not.toHaveAttribute('aria-labelledby');
        expect(link).not.toContainElement(results.getByTestId('youtube-title-image'));
    });

    it('hides the "continue" cue from screen readers, which already hear a link', () => {
        const results = render(<PostHeader post={mockYouTubePost} />);
        expect(results.getByText('continue').closest('[aria-hidden="true"]')).not.toBeNull();
    });

});
