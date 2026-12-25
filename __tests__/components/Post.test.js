// ABOUTME: Tests that Post renders a post's intro and body through PostToHtml,
// ABOUTME: so relative links come out root-relative and a clicked video thumbnail starts the video.

import { Post } from '@/components/Post';
import { fireEvent, render } from '@testing-library/react';

jest.mock('@/components/PostLink', () => ({ PostLink: ({ post, children, ...props }) => <span {...props}>{children}</span> }));
jest.mock('@/components/PostMetaInfo', () => () => null);
jest.mock('lucide-react', () => ({ ChevronRight: () => <svg/> }));
const mockPostTitleImageProps = [];
jest.mock('@/components/PostTitleImage', () => function MockPostTitleImage(props) {
    mockPostTitleImageProps.push(props);
    return null;
});

const mockPost = {
    title: 'DUMMY_TITLE',
    intro: '<a data-testid="intro-link" href="archive/1">intro link</a>',
    body: '<a data-testid="body-link" href="archive/2">body link</a>',
};

describe('Post', () => {
    it('renders the intro with relative links made root-relative', () => {
        const { getByTestId } = render(<Post post={mockPost} showBody={false}/>);
        expect(getByTestId('intro-link').getAttribute('href')).toBe('/archive/1');
    });

    it('renders the body with relative links made root-relative', () => {
        const { getByTestId } = render(<Post post={mockPost} showBody={true}/>);
        expect(getByTestId('body-link').getAttribute('href')).toBe('/archive/2');
    });

    it('prioritizes the title image only when asked to', () => {
        mockPostTitleImageProps.length = 0;
        render(<Post post={mockPost} showBody={false}/>);
        expect(mockPostTitleImageProps[0].prioritize).toBeFalsy();

        mockPostTitleImageProps.length = 0;
        render(<Post post={mockPost} showBody={false} prioritizeTitleImage={true}/>);
        expect(mockPostTitleImageProps[0].prioritize).toBe(true);
    });

    it('lets the title image keep its own shape only when asked to', () => {
        mockPostTitleImageProps.length = 0;
        render(<Post post={mockPost} showBody={false}/>);
        expect(mockPostTitleImageProps[0].className).toBeUndefined();

        mockPostTitleImageProps.length = 0;
        render(<Post post={mockPost} showBody={true} naturalTitleImage={true}/>);
        expect(mockPostTitleImageProps[0].className).toContain('naturalTitleImage');
    });

    it('lets the title image open large only when asked to', () => {
        mockPostTitleImageProps.length = 0;
        render(<Post post={mockPost} showBody={false} naturalTitleImage={true}/>);
        expect(mockPostTitleImageProps[0].viewable).toBeFalsy();

        mockPostTitleImageProps.length = 0;
        render(<Post post={mockPost} showBody={true} viewableTitleImage={true}/>);
        expect(mockPostTitleImageProps[0].viewable).toBe(true);
    });

    it('omits the body when showBody is false', () => {
        const { queryByTestId } = render(<Post post={mockPost} showBody={false}/>);
        expect(queryByTestId('body-link')).toBeNull();
    });

    it('shows a "continue" link when the body is hidden and the post has one', () => {
        const { getByTestId } = render(<Post post={mockPost} showBody={false}/>);
        expect(getByTestId('post-continue').textContent).toContain('continue');
    });

    it('shows a "continue" link for a listed post, whose body was left out but noted', () => {
        const { getByTestId } = render(<Post post={{ ...mockPost, body: null, hasBody: true }} showBody={false}/>);
        expect(getByTestId('post-continue')).not.toBeNull();
    });

    it('shows no "continue" link when the post has no body', () => {
        const { queryByTestId } = render(<Post post={{ ...mockPost, body: '' }} showBody={false}/>);
        expect(queryByTestId('post-continue')).toBeNull();
        const listed = render(<Post post={{ ...mockPost, body: null, hasBody: false }} showBody={false}/>);
        expect(listed.queryByTestId('post-continue')).toBeNull();
    });

    it('shows no "continue" link when the body is already shown', () => {
        const { queryByTestId } = render(<Post post={mockPost} showBody={true}/>);
        expect(queryByTestId('post-continue')).toBeNull();
    });

    it('plays a video when its thumbnail is clicked', () => {
        const post = { ...mockPost, body: '<iframe src="https://www.youtube.com/embed/abc123"></iframe>' };
        const { getByTestId, queryByTestId } = render(<Post post={post} showBody={true}/>);

        fireEvent.click(getByTestId('youtube-facade'));

        expect(queryByTestId('youtube-facade')).toBeNull();
        expect(getByTestId('youtube-embed').getAttribute('src')).toBe('https://www.youtube.com/embed/abc123?autoplay=1');
    });

    it('listens for resizes once per post, and stops when it goes away', () => {
        const add = jest.spyOn(window, 'addEventListener');
        const remove = jest.spyOn(window, 'removeEventListener');
        const resizeAdds = () => add.mock.calls.filter(([type]) => type === 'resize');

        const { rerender, unmount } = render(<Post post={mockPost} showBody={true}/>);
        rerender(<Post post={mockPost} showBody={true}/>);
        expect(resizeAdds()).toHaveLength(1);

        unmount();
        expect(remove).toHaveBeenCalledWith('resize', resizeAdds()[0][1]);
        add.mockRestore();
        remove.mockRestore();
    });
});

describe('Post title heading', () => {
    it('is an h2 by default, as in the archive and tag listings', () => {
        const { getByRole } = render(<Post post={mockPost} showBody={false}/>);
        expect(getByRole('heading', { level: 2, name: mockPost.title })).toBeTruthy();
    });

    it('is an h1 when the post is the page, as on its own page', () => {
        const { getByRole, queryByRole } = render(<Post post={mockPost} showBody={true} titleAs="h1"/>);
        expect(getByRole('heading', { level: 1, name: mockPost.title })).toBeTruthy();
        expect(queryByRole('heading', { level: 2 })).toBeNull();
    });
});

describe('Post footer', () => {
    it('hides its decorative "• • •" from screen readers (#128)', () => {
        const { getByText } = render(<Post post={mockPost} showBody={false}/>);
        expect(getByText('• • •').closest('[aria-hidden="true"]')).not.toBeNull();
    });
});
