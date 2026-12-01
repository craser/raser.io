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

    it('names the card\'s link by the post title alone, though the whole card is the link (#124)', () => {
        const results = render(<PostHeader post={mockYouTubePost} />);
        const link = results.getByRole('link', { name: 'DUMMY_TITLE' });
        const heading = results.getByRole('heading', { level: 3 });
        expect(link).toHaveAttribute('aria-labelledby', heading.id);
        expect(link).toContainElement(heading);
        expect(link).toContainElement(results.getByTestId('youtube-title-image'));
    });

    it('hides the "continue" cue from screen readers, which already hear a link', () => {
        const results = render(<PostHeader post={mockYouTubePost} />);
        expect(results.getByText('continue').closest('[aria-hidden="true"]')).not.toBeNull();
    });

    it('gives each card\'s title its own id', () => {
        const results = render(<><PostHeader post={mockYouTubePost} /><PostHeader post={{ ...mockYouTubePost, entryId: 1 }} /></>);
        const [a, b] = results.getAllByRole('heading', { level: 3 });
        expect(a.id).toBeTruthy();
        expect(a.id).not.toBe(b.id);
    });
});
