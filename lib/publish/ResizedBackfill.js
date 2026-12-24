// ABOUTME: Makes the resized copies that photos already on the CDN are missing.
// ABOUTME: Only reads the originals; a photo that fails is reported and the rest carry on.

import { isResizable, RESIZED_WIDTHS, resizedFolder } from '@/lib/images/ResizedCopies';

const AT_ONCE = 4;
const PROGRESS_EVERY = 100;

export default class ResizedBackfill {
    #cdn;
    #resizedCopies;
    #log;

    /**
     * @param cdn {{list: Function, download: Function}} a CdnStore
     * @param resizedCopies {{upload: Function}} a ResizedCopyStore
     * @param log {function(string)} prints a line of progress
     */
    constructor({ cdn, resizedCopies, log }) {
        this.#cdn = cdn;
        this.#resizedCopies = resizedCopies;
        this.#log = log;
    }

    /**
     * @returns {Promise<{missing: number, made: number, failures: string[]}>} photos needing copies,
     * photos whose copies were made, and a line for each photo that failed
     */
    async run({ dryRun = false } = {}) {
        const names = await this.#findMissing();
        const failures = [];
        let made = 0;
        if (!dryRun) {
            const queue = names.values();
            let finished = 0;
            // The workers share one iterator, so each photo is taken once.
            const work = async () => {
                for (const name of queue) {
                    try {
                        await this.#resizedCopies.upload(name, await this.#cdn.download(name));
                        made += 1;
                    } catch (error) {
                        failures.push(`${name}: ${error.message}`);
                    }
                    finished += 1;
                    if (finished % PROGRESS_EVERY === 0) {
                        this.#log(`${finished} of ${names.length}`);
                    }
                }
            };
            await Promise.all(Array.from({ length: AT_ONCE }, work));
        }
        return { missing: names.length, made, failures };
    }

    /** Photos at the zone root that lack a copy at any width. */
    async #findMissing() {
        const originals = [...(await this.#cdn.list()).keys()].filter(isResizable);
        const listings = await Promise.all(RESIZED_WIDTHS.map(width => this.#cdn.list(resizedFolder(width))));
        return originals.filter(name => listings.some(listing => !listing.has(`${name}.webp`)));
    }
}
