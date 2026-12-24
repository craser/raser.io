// ABOUTME: The site's one use of next/image: loads resized copies of photos on our CDN, and serves every other image as-is.
// ABOUTME: When a copy is missing, the original is loaded from the CDN instead of showing a broken image.

import { useState } from 'react';
import Image from 'next/image';
import { hasResizedCopies, resizedCopyUrl } from '@/lib/images/ResizedCopies';

/**
 * The copies are made ahead of time, when a photo is published, so nothing is resized on request.
 *
 * @param onError called only when there is nothing left to try: the original failed to load
 */
export default function OptimizedImage({ src, alt, onError, ...props }) {
    // Holds the failed image's URL rather than a flag, so a new src gets its own chance to load its copies.
    const [failedSrc, setFailedSrc] = useState(null);
    const resized = hasResizedCopies(src) && src !== failedSrc;

    const handleError = (event) => {
        if (resized) {
            setFailedSrc(src);
        } else {
            onError?.(event);
        }
    };

    return (
        <Image {...props} src={src} alt={alt} loader={resized ? resizedCopyUrl : undefined} unoptimized={!resized}
               onError={handleError}/>
    );
}
