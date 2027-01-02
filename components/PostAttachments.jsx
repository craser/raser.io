// ABOUTME: Lists a post's attachments beside it: images (other than the hero) as thumbnails that open full size
// ABOUTME: in a modal, then every other file as a link: a GPX file to its interactive map, anything else to the file
// ABOUTME: itself in a new window. Renders nothing if there are none.

import Link from 'next/link';
import styles from './PostAttachments.module.scss';
import PageSection from '@/components/frontpage/PageSection';
import ViewableImage from '@/components/ViewableImage';
import SiteConfig from '@/lib/SiteConfig';
import { isGpxFile } from '@/lib/maps/TrackMap';
import { getTrackMapLink } from '@/lib/util/Links';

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
                                <ViewableImage src={getAttachmentUrl(image)} label={describe(image)}
                                               sizes={THUMBNAIL_SIZES} className={styles.image}
                                               buttonClassName={styles.thumbnail}/>
                            </li>
                        ))}
                    </ul>
                }
                {files.length > 0 &&
                    <ul className={styles.files}>
                        {files.map(file => (
                            <li key={file.attachmentId}>
                                {isGpxFile(file.fileName)
                                    ? <Link href={getTrackMapLink(post, file.fileName)} data-testid="attachment-map-link">
                                        {file.fileName}
                                    </Link>
                                    : <a href={getAttachmentUrl(file)} target="_blank" rel="noopener noreferrer">
                                        {file.fileName}
                                    </a>
                                }
                            </li>
                        ))}
                    </ul>
                }
            </PageSection>
        </aside>
    );
}
