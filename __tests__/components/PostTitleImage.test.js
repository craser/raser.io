import PostTitleImage from "@/components/PostTitleImage.jsx";
import { fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import { userEvent } from '@testing-library/user-event';
import { useAnalytics } from "@/components/analytics/AnalyticsProvider";
import ModalProvider from '@/components/modal/ModalProvider';

jest.mock('@/lib/SiteConfig', () => {
    return class {
        getValue(key, post) {
            return `https://raserio.b-cdn.net/proof-of-config-call-${post.imageFileName}`;
        }

        getEndpoint() {
            return '/maps/mapimageuri/dummy';
        }
    };
});

jest.mock('@/components/analytics/AnalyticsProvider');


describe('PostTitleImage', () => {
    beforeAll(() => {
        useAnalytics.mockReturnValue({
            fireImgFail: jest.fn(),
        });
    });

    it('should return an img tag that loads a resized copy of the configured url', async () => {
        const { container } = await render(<PostTitleImage post={{
            imageFileName: 'test.jpg',
            imageFileType: 'image'
        }}/>);
        const img = container.querySelector('img');
        expect(img).not.toBeNull();
        expect(img.getAttribute('src')).toMatch(/^https:\/\/raserio\.b-cdn\.net\/resized\/\d+\/proof-of-config-call-test\.jpg\.webp$/);
    });

    it('should pass the sizes hint through, so previews download a smaller file', async () => {
        const { container } = await render(<PostTitleImage sizes="30vw" post={{
            imageFileName: 'test.jpg',
            imageFileType: 'image'
        }}/>);
        expect(container.querySelector('img')).toHaveAttribute('sizes', '30vw');
    });

    it('should load the image lazily by default', async () => {
        const { container } = await render(<PostTitleImage post={{
            imageFileName: 'test.jpg',
            imageFileType: 'image'
        }}/>);
        expect(container.querySelector('img')).toHaveAttribute('loading', 'lazy');
    });

    it('should fetch the image straight away, ahead of other images, when asked to prioritize it', async () => {
        const { container } = await render(<PostTitleImage prioritize post={{
            imageFileName: 'test.jpg',
            imageFileType: 'image'
        }}/>);
        expect(container.querySelector('img')).toHaveAttribute('loading', 'eager');
        expect(container.querySelector('img')).toHaveAttribute('fetchpriority', 'high');
    });

    it('should signal analytics if the image fails to load', async () => {
        const { container } = await render(<PostTitleImage post={{
            imageFileName: 'test.jpg',
            imageFileType: 'image'
        }}/>);
        const img = container.querySelector('img');
        fireEvent.error(img); // the resized copy
        fireEvent.error(img); // the original
        expect(useAnalytics().fireImgFail).toHaveBeenCalled();
    });

    it('should reserve a fixed 3:2 box, so the page does not shift when the image loads', async () => {
        const { container } = await render(<PostTitleImage post={{
            imageFileName: 'test.jpg',
            imageFileType: 'image'
        }}/>);
        const img = container.querySelector('img');
        expect(img.getAttribute('width')).toEqual('1500');
        expect(img.getAttribute('height')).toEqual('1000');
    });

    describe('opening large', () => {
        const PHOTO_POST = { title: 'Joshua Tree', imageFileName: 'test.jpg', imageFileType: 'image' };
        const MAP_POST = { title: 'Big Sky', imageFileName: 'ride.gpx', imageFileType: 'image' };

        afterEach(() => {
            delete global.fetch;
        });

        it('is off by default, so the image is not a button', () => {
            render(<PostTitleImage post={PHOTO_POST}/>);
            expect(screen.queryByTestId('view-image')).toBeNull();
        });

        it('opens a photo full size when viewable', async () => {
            render(<ModalProvider><PostTitleImage post={PHOTO_POST} viewable prioritize/></ModalProvider>);
            const button = screen.getByTestId('view-image');
            expect(button).toHaveAttribute('aria-label', 'View title image for Joshua Tree');
            expect(button.querySelector('img')).toHaveAttribute('fetchpriority', 'high');

            await userEvent.click(button);
            expect(screen.getByTestId('full-size-image').getAttribute('src')).toContain('test.jpg');
        });

        it('opens a map full size when viewable, once its URL is known', async () => {
            const mapUrl = 'https://raserio.b-cdn.net/maps/ride.png';
            global.fetch = jest.fn().mockResolvedValue({ ok: true, text: async () => mapUrl });
            render(<ModalProvider><PostTitleImage post={MAP_POST} viewable/></ModalProvider>);
            expect(screen.queryByTestId('view-image')).toBeNull();

            await userEvent.click(await screen.findByTestId('view-image'));
            expect(screen.getByTestId('full-size-image')).toHaveAttribute('src', mapUrl);
        });
    });
});
