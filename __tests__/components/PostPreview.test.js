import { PostPreview } from '@/components/PostPreview';
import { render } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@/components/PostPreview.module.scss', () => ({}));

const mockPost = {
    entryId: 7,
    title: 'DUMMY_TITLE',
    intro: 'DUMMY_INTRO',
    body: 'DUMMY_BODY',
}

describe('PostPreview', () => {
    it('Should render', () => {
        const results = render(<PostPreview post={mockPost} />);
        expect(results.findByTestId('postPreview')).not.toBeNull();
    });
    
    it('titles the post with an h3, under its "next"/"previous" section heading', () => {
        const results = render(<PostPreview post={mockPost} />);
        expect(results.getByRole('heading', { level: 3, name: 'DUMMY_TITLE' })).toBeTruthy();
        expect(results.queryByRole('heading', { level: 1 })).toBeNull();
    });

    it('Should NOT render if post is null', () => {
        const results = render(<PostPreview />);
        expect(results.container.getElementsByClassName('postPreview').length).toBe(0);
    });

    it('links the title alone, so the link\'s name is all of its visible text (#124, WCAG 2.5.3)', () => {
        const results = render(<PostPreview post={mockPost} />);
        const link = results.getByRole('link', { name: 'DUMMY_TITLE' });
        expect(results.getAllByRole('link')).toHaveLength(1);
        expect(results.getByRole('heading', { level: 3 })).toContainElement(link);
        expect(link).not.toHaveAttribute('aria-labelledby');
    });

    it('hides the bullet between the date and the read time from screen readers (#128)', () => {
        const results = render(<PostPreview post={mockPost} />);
        expect(results.getByText('•').closest('[aria-hidden="true"]')).not.toBeNull();
    });
});
