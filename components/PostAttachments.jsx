// ABOUTME: Lists a post's attachments beside it: images (other than the hero) as thumbnails that open full size
// ABOUTME: in a modal, then every other file as a link that opens in a new window. Renders nothing if there are none.

import { useState } from 'react';
import styles from './PostAttachments.module.scss';
import PageSection from '@/components/frontpage/PageSection';
import Modal from '@/components/Modal';
import OptimizedImage from '@/components/OptimizedImage';
import TitleImage from '@/components/TitleImage';
import SiteConfig from '@/lib/SiteConfig';

/** Thumbnails fill a two-up grid on small screens, and a column about 300px wide beside the post otherwise. */
const THUMBNAIL_SIZES = '(max-width: 760px) 50vw, 300px';

export function getAttachmentUrl(attachment) {
    // Attachments live beside title images on the CDN.
    return new SiteConfig().getValue('images.postcard', { imageFileName: attachment.fileName });
}

/** The post's images, less its hero, then its other files: the two groups the listing shows. */
export function groupAttachments(post) {
    const attachments = post.attachments ?? [];
    return {
        images: attachments.filter(a => a.fileType === 'image' && a.fileName !== post.imageFileName),
        files: attachments.filter(a => a.fileType !== 'image'),
    };
}

export function hasListableAttachments(post) {
    const { images, files } = groupAttachments(post);
    return images.length > 0 || files.length > 0;
}

function describe(attachment) {
    return attachment.description || attachment.title || attachment.fileName;
}

export default function PostAttachments({ post, className }) {
    const [viewing, setViewing] = useState(null);
    const { images, files } = groupAttachments(post);
    if (images.length === 0 && files.length === 0) {
        return null;
    }

    return (
        <aside className={className}>
            <PageSection title="Attachments">
                {images.length > 0 &&
                    <ul className={styles.images}>
                        {images.map(image => (
                            <li key={image.attachmentId}>
                                <button type="button" className={styles.thumbnail} aria-label={`View ${describe(image)}`}
                                        onClick={() => setViewing(image)}>
                                    <TitleImage src={getAttachmentUrl(image)} sizes={THUMBNAIL_SIZES} alt=""
                                                className={styles.image}/>
                                </button>
                            </li>
                        ))}
                    </ul>
                }
                {files.length > 0 &&
                    <ul className={styles.files}>
                        {files.map(file => (
                            <li key={file.attachmentId}>
                                <a href={getAttachmentUrl(file)} target="_blank" rel="noopener noreferrer">
                                    {file.fileName}
                                </a>
                            </li>
                        ))}
                    </ul>
                }
                {viewing &&
                    <Modal label={describe(viewing)} onDismiss={() => setViewing(null)} className={styles.viewer}>
                        <FullSizeImage attachment={viewing}/>
                    </Modal>
                }
            </PageSection>
        </aside>
    );
}

/**
 * The image at its own shape, as large as the viewport allows. The width and height only pick the largest copy;
 * CSS sizes it from the image's natural dimensions once it loads. There is deliberately no `sizes`: with it the
 * browser would shrink a small photo, since copies are never enlarged to the widths their names claim.
 */
function FullSizeImage({ attachment }) {
    return (
        <OptimizedImage src={getAttachmentUrl(attachment)} alt={describe(attachment)} width={2400} height={2400}
                        className={styles.fullSize} data-testid="full-size-image"/>
    );
}
