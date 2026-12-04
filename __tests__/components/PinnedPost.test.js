// ABOUTME: Tests the PinnedPost wrapper: it renders its children along with the "Pinned post" label as real text.
// ABOUTME: The border and vertical styling are CSS and are not covered here.

import { render } from '@testing-library/react';
import '@testing-library/jest-dom';
import PinnedPost from '@/components/PinnedPost';

jest.mock('@/components/PinnedPost.module.scss', () => ({}));

describe('PinnedPost', () => {
    it('renders its children and the "Pinned post" label', () => {
        const { getByTestId, getByText } = render(<PinnedPost><span>card</span></PinnedPost>);
        expect(getByTestId('pinned-post')).toContainElement(getByText('card'));
        expect(getByTestId('pinned-post')).toContainElement(getByText('Pinned post'));
    });
});
