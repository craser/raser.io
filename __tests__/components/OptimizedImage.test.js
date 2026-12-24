// ABOUTME: Tests the image shim: CDN photos load as ready-made resized copies, and when a copy is missing
// ABOUTME: the original is loaded instead of showing a broken image.

import OptimizedImage from '@/components/OptimizedImage';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

const CDN_SRC = 'https://raserio.b-cdn.net/photo.jpg';
const OTHER_CDN_SRC = 'https://raserio.b-cdn.net/other.jpg';
const OTHER_HOST_SRC = 'https://i.ytimg.com/vi/abc/hqdefault.jpg';

const image = (props) => <OptimizedImage alt="" width={600} height={400} sizes="100vw" data-testid="image" {...props}/>;
const copyUrlOf = (name) => new RegExp(`^https://raserio\\.b-cdn\\.net/resized/\\d+/${name}\\.webp$`);
const getImage = () => screen.getByTestId('image');

test('loads the resized copies of CDN photos, without using the Next image API', () => {
    render(image({ src: CDN_SRC }));

    expect(getImage().getAttribute('src')).toMatch(copyUrlOf('photo.jpg'));
    expect(getImage().getAttribute('srcset')).toContain('https://raserio.b-cdn.net/resized/640/photo.jpg.webp 640w');
    expect(getImage().outerHTML).not.toContain('/_next/image');
});

test('loads images from other hosts unchanged', () => {
    render(image({ src: OTHER_HOST_SRC }));

    expect(getImage()).toHaveAttribute('src', OTHER_HOST_SRC);
});

test('loads the original when a copy is missing', () => {
    render(image({ src: CDN_SRC }));

    fireEvent.error(getImage());

    expect(getImage()).toHaveAttribute('src', CDN_SRC);
    expect(getImage()).not.toHaveAttribute('srcset');
});

test('does not report a missing copy as a failure, since the original can still load', () => {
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

test('reports a failure straight away for images that have no copies', () => {
    const onError = jest.fn();
    render(image({ src: OTHER_HOST_SRC, onError }));

    fireEvent.error(getImage());

    expect(onError).toHaveBeenCalledTimes(1);
});

test('tries the resized copies again when it is given a different image', () => {
    const { rerender } = render(image({ src: CDN_SRC }));
    fireEvent.error(getImage());

    rerender(image({ src: OTHER_CDN_SRC }));

    expect(getImage().getAttribute('src')).toMatch(copyUrlOf('other.jpg'));
});
