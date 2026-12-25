// ABOUTME: A title-image-shaped picture that opens large in a modal when clicked: a post's hero on its own page,
// ABOUTME: or an attachment's thumbnail.

import { useState } from 'react';
import styles from './ViewableImage.module.scss';
import Modal from '@/components/Modal';
import OptimizedImage from '@/components/OptimizedImage';
import TitleImage from '@/components/TitleImage';

/**
 * @param label what the image is: names the button ("View <label>") and the modal, and is the large image's alt text
 * @param buttonClassName added to the button the image is drawn in
 * @param imageProps everything else goes to the TitleImage that's drawn on the page
 */
export default function ViewableImage({ src, label, buttonClassName, ...imageProps }) {
    const [viewing, setViewing] = useState(false);

    return (
        <>
            <button type="button" className={[styles.button, buttonClassName].filter(Boolean).join(' ')}
                    aria-label={`View ${label}`} data-testid="view-image" onClick={() => setViewing(true)}>
                <TitleImage src={src} {...imageProps}/>
            </button>
            {viewing &&
                <Modal label={label} onDismiss={() => setViewing(false)} className={styles.viewer}>
                    <FullSizeImage src={src} alt={label}/>
                </Modal>
            }
        </>
    );
}

/**
 * The image at its own shape, as large as the viewport allows. The width and height only pick the largest copy;
 * CSS sizes it from the image's natural dimensions once it loads. There is deliberately no `sizes`: with it the
 * browser would shrink a small photo, since copies are never enlarged to the widths their names claim.
 */
function FullSizeImage({ src, alt }) {
    return (
        <OptimizedImage src={src} alt={alt} width={2400} height={2400}
                        className={styles.fullSize} data-testid="full-size-image"/>
    );
}
