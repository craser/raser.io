// ABOUTME: Tests ViewableImage: a title-image-shaped picture that opens at its own shape in a modal when clicked,
// ABOUTME: and closes again, whether it's used for a post's hero or an attachment thumbnail.
import { render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { userEvent } from '@testing-library/user-event';
import ModalProvider from '@/components/modal/ModalProvider';
import ViewableImage from '@/components/ViewableImage';

const SRC = 'https://raserio.b-cdn.net/b.jpg';

function renderImage(props) {
    return render(<ModalProvider><ViewableImage src={SRC} label="The view" {...props}/></ModalProvider>);
}

describe('ViewableImage', () => {
    it('draws the image inside a button that says what it opens', () => {
        renderImage({ className: 'picture', buttonClassName: 'frame' });
        const button = screen.getByTestId('view-image');
        expect(button).toHaveAttribute('aria-label', 'View The view');
        expect(button).toHaveClass('frame');
        expect(button.querySelector('img')).toHaveClass('picture');
        expect(screen.queryByTestId('modal')).toBeNull();
    });

    it('opens the image full size when clicked, and closes it', async () => {
        const user = userEvent.setup();
        renderImage();
        await user.click(screen.getByTestId('view-image'));

        const dialog = screen.getByTestId('modal');
        expect(dialog).toHaveAttribute('aria-label', 'The view');
        const image = within(dialog).getByTestId('full-size-image');
        expect(image.getAttribute('src')).toContain('b.jpg');
        expect(image).toHaveAttribute('alt', 'The view');

        await user.click(within(dialog).getByRole('button'));
        expect(screen.queryByTestId('modal')).toBeNull();
    });
});
