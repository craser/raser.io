// ABOUTME: Tests the image shim: CDN photos are resized by the optimizer, and when it refuses one (as Vercel does
// ABOUTME: once the monthly quota is spent) the original is loaded from the CDN instead of showing a broken image.

import OptimizedImage from '@/components/OptimizedImage';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

const CDN_SRC = 'https://raserio.b-cdn.net/photo.jpg';
const OTHER_CDN_SRC = 'https://raserio.b-cdn.net/other.jpg';
const OTHER_HOST_SRC = 'https://i.ytimg.com/vi/abc/hqdefault.jpg';

const image = (props) => <OptimizedImage alt="" width={600} height={400} sizes="100vw" data-testid="image" {...props}/>;
const getImage = () => screen.getByTestId('image');

test('loads CDN photos through the optimizer', () => {
    render(image({ src: CDN_SRC }));

    expect(getImage().getAttribute('src')).toMatch(/\/_next\/image\?url=/);
    expect(getImage()).toHaveAttribute('srcset');
});

test('loads images from other hosts unchanged', () => {
    render(image({ src: OTHER_HOST_SRC }));

    expect(getImage()).toHaveAttribute('src', OTHER_HOST_SRC);
});

test('loads the original when the optimizer refuses the image', () => {
    render(image({ src: CDN_SRC }));

    fireEvent.error(getImage());

    expect(getImage()).toHaveAttribute('src', CDN_SRC);
    expect(getImage()).not.toHaveAttribute('srcset');
});

test('does not report a refusal as a failure, since the original can still load', () => {
    const onError = jest.fn();
    render(image({ src: CDN_SRC, onError }));

    fireEvent.error(getImage());

    expect(onError).not.toHaveBeenCalled();
});

test('reports a failure when the original fails too', () => {
    const onError = jest.fn();
    render(image({ src: CDN_SRC, onError }));

    fireEvent.error(getImage());
    fireEvent.error(getImage());

    expect(onError).toHaveBeenCalledTimes(1);
});

test('reports a failure straight away for images the optimizer never handled', () => {
    const onError = jest.fn();
    render(image({ src: OTHER_HOST_SRC, onError }));

    fireEvent.error(getImage());

    expect(onError).toHaveBeenCalledTimes(1);
});

test('tries the optimizer again when it is given a different image', () => {
    const { rerender } = render(image({ src: CDN_SRC }));
    fireEvent.error(getImage());

    rerender(image({ src: OTHER_CDN_SRC }));

    expect(getImage().getAttribute('src')).toMatch(/\/_next\/image\?url=/);
    expect(getImage().getAttribute('src')).toContain(encodeURIComponent(OTHER_CDN_SRC));
});
