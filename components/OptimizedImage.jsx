// ABOUTME: The site's one use of next/image: resizes photos on our CDN, and serves every other image as-is.
// ABOUTME: When the optimizer refuses a photo, the original is loaded from the CDN instead of showing a broken image.

import { useState } from 'react';
import Image from 'next/image';
import { isOptimizable } from '@/lib/images/OptimizedImageHost';

/**
 * Vercel resizes a limited number of images each month, then answers 402 for any size it hasn't already made.
 *
 * @param onError called only when there is nothing left to try: the original failed to load
 */
export default function OptimizedImage({ src, alt, onError, ...props }) {
    // Holds the refused image's URL rather than a flag, so a new src gets its own chance to be resized.
    const [refusedSrc, setRefusedSrc] = useState(null);
    const optimized = isOptimizable(src) && src !== refusedSrc;

    const handleError = (event) => {
        if (optimized) {
            setRefusedSrc(src);
        } else {
            onError?.(event);
        }
    };

    return <Image {...props} src={src} alt={alt} unoptimized={!optimized} onError={handleError}/>;
}
