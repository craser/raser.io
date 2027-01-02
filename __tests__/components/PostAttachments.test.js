// ABOUTME: Tests PostAttachments: when the listing shows, images before other files with the hero left out,
// ABOUTME: images opening full size in a modal, GPX files linking to their map, and other files to a new window.
import { fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { userEvent } from '@testing-library/user-event';
import ModalProvider from '@/components/modal/ModalProvider';
import PostAttachments, { hasListableAttachments } from '@/components/PostAttachments';

const CDN = 'https://raserio.b-cdn.net';

function attachment(fileName, fileType, extra = {}) {
    return { attachmentId: fileName, fileName, fileType, title: fileName, description: null, ...extra };
}

function post(attachments, imageFileName = 'hero.jpg') {
    return { entryId: 1, imageFileName, imageFileType: 'image', attachments };
}

function renderAttachments(p) {
    return render(<ModalProvider><PostAttachments post={p}/></ModalProvider>);
}

describe('hasListableAttachments', () => {
    it('is false with no attachments', () => {
        expect(hasListableAttachments(post([]))).toBe(false);
        expect(hasListableAttachments({ entryId: 1 })).toBe(false);
    });

    it('is false when the only image is the hero', () => {
        expect(hasListableAttachments(post([attachment('hero.jpg', 'image')]))).toBe(false);
    });

    it('is true for an image other than the hero', () => {
        expect(hasListableAttachments(post([attachment('hero.jpg', 'image'), attachment('b.jpg', 'image')]))).toBe(true);
    });

    it('is true for any non-image attachment', () => {
        expect(hasListableAttachments(post([attachment('hero.jpg', 'image'), attachment('a.pdf', 'document')]))).toBe(true);
        expect(hasListableAttachments(post([attachment('ride.gpx', 'map')]))).toBe(true);
    });
});

describe('PostAttachments', () => {
    beforeEach(() => {
        HTMLDialogElement.prototype.showModal.mockClear();
    });

    it('renders nothing when there is nothing to list', () => {
        const { container } = renderAttachments(post([attachment('hero.jpg', 'image')]));
        expect(container.querySelector('[data-testid="page-section"]')).toBeNull();
    });

    it('is a section titled Attachments', () => {
        renderAttachments(post([attachment('a.pdf', 'document')]));
        expect(screen.getByTestId('page-section-title')).toHaveTextContent('Attachments');
    });

    it('lists images, leaving out the hero, before other files', () => {
        renderAttachments(post([
            attachment('notes.pdf', 'document'),
            attachment('hero.jpg', 'image'),
            attachment('ride.gpx', 'map'),
            attachment('b.jpg', 'image', { title: 'The view' }),
        ]));
        const section = screen.getByTestId('page-section');
        const items = within(section).getAllByRole('listitem');
        expect(items).toHaveLength(3);
        expect(within(items[0]).getByRole('button', { name: 'View The view' })).toBeInTheDocument();
        expect(within(section).queryByAltText('hero.jpg')).toBeNull();
        // Other files keep their order among themselves.
        expect(within(items[1]).getByRole('link')).toHaveTextContent('notes.pdf');
        expect(within(items[2]).getByRole('link')).toHaveTextContent('ride.gpx');
    });

    it('links other files to the CDN, opening in a new window', () => {
        renderAttachments(post([attachment('notes.pdf', 'document')]));
        const link = screen.getByRole('link', { name: 'notes.pdf' });
        expect(link).toHaveAttribute('href', `${CDN}/notes.pdf`);
        expect(link).toHaveAttribute('target', '_blank');
        expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });

    it('links a GPX file to its interactive map, in the same window', () => {
        renderAttachments({ ...post([attachment('ride.gpx', 'map')]), entryId: 3412 });
        const link = screen.getByTestId('attachment-map-link');
        expect(link).toHaveAttribute('href', '/archive/3412/maps/ride.gpx');
        expect(link).not.toHaveAttribute('target');
        expect(link).toHaveTextContent('ride.gpx');
    });

    it('links a GPX file to its map whatever its attachment type', () => {
        renderAttachments(post([attachment('RIDE.GPX', 'document')]));
        expect(screen.getByTestId('attachment-map-link')).toHaveAttribute('href', '/archive/1/maps/RIDE.GPX');
    });

    it('opens an image full size in a modal, and closes it', async () => {
        const user = userEvent.setup();
        renderAttachments(post([attachment('b.jpg', 'image', { title: 'The view' })]));
        expect(screen.queryByRole('dialog')).toBeNull();

        await user.click(screen.getByRole('button', { name: 'View The view' }));
        const dialog = screen.getByRole('dialog', { name: 'The view' });
        expect(within(dialog).getByRole('img', { name: 'The view' }).getAttribute('src')).toContain('b.jpg');

        await user.click(within(dialog).getByRole('button', { name: 'Close' }));
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('offers only one copy in the modal, so a small photo keeps its true size', async () => {
        const user = userEvent.setup();
        renderAttachments(post([attachment('b.jpg', 'image', { title: 'The view' })]));
        await user.click(screen.getByRole('button', { name: 'View The view' }));

        // With w descriptors the browser would scale a small photo's drawn size down to match the claimed width.
        const srcset = screen.getByTestId('full-size-image').getAttribute('srcset');
        expect(srcset).toContain('b.jpg');
        expect(srcset).not.toMatch(/\s\d+w(,|$)/);
    });

    it('shows the original in the modal when the image has no resized copy', async () => {
        const user = userEvent.setup();
        renderAttachments(post([attachment('b.jpg', 'image', { title: 'The view' })]));
        await user.click(screen.getByRole('button', { name: 'View The view' }));

        fireEvent.error(screen.getByTestId('full-size-image'));

        expect(screen.getByTestId('full-size-image')).toHaveAttribute('src', `${CDN}/b.jpg`);
    });
});
