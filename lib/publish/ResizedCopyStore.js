// ABOUTME: Stores and removes the resized copies of a photo on the CDN.
// ABOUTME: Files that are not resizable photos are ignored.

import { isResizable, RESIZED_WIDTHS, resizedPath } from '@/lib/images/ResizedCopies';
import PublishError from '@/lib/publish/PublishError';
import resizeImage from '@/lib/publish/resizeImage';

export default class ResizedCopyStore {
    #cdn;
    #resize;

    constructor({ cdn, resize = resizeImage }) {
        this.#cdn = cdn;
        this.#resize = resize;
    }

    /**
     * Makes every copy before uploading any, so a photo that cannot be resized leaves the CDN untouched.
     */
    async upload(name, bytes) {
        if (!isResizable(name)) {
            return;
        }
        const copies = [];
        for (const width of RESIZED_WIDTHS) {
            copies.push({ path: resizedPath(name, width), copy: await this.#makeCopy(name, bytes, width) });
        }
        for (const { path, copy } of copies) {
            await this.#cdn.upload(path, copy, 'image/webp');
        }
    }

    async delete(name) {
        if (!isResizable(name)) {
            return;
        }
        for (const width of RESIZED_WIDTHS) {
            await this.#cdn.delete(resizedPath(name, width));
        }
    }

    async #makeCopy(name, bytes, width) {
        try {
            return await this.#resize(bytes, width);
        }
        catch (error) {
            throw new PublishError(`Could not resize ${name}: ${error.message}`);
        }
    }
}
