// ABOUTME: Rebuilds a local post folder from a published post for `npm run blog-post -- --pull <entry-id>`.
// ABOUTME: Downloads the post's files from the CDN, then checks the folder the way a publish would.

import fs from 'node:fs';
import path from 'node:path';
import { CDN_BASE_URL } from '@/lib/publish/constants';
import { readPostFolder } from '@/lib/publish/PostFolder';
import { buildPostRecord } from '@/lib/publish/postRecord';
import PublishError from '@/lib/publish/PublishError';
import { buildPulledFolder, roundTripDifferences } from '@/lib/publish/pulledFolder';
import { validatePostFolder } from '@/lib/publish/validate';

export default class Puller {
    #reader;
    #fetch;
    #log;

    /**
     * @param reader {{getPost: function(number): Promise<Object|null>}} a PostReader
     * @param fetch {Function} fetches the post's files from the public CDN
     * @param log {function(string)} prints a line of progress
     */
    constructor({ reader, fetch = globalThis.fetch, log }) {
        this.#reader = reader;
        this.#fetch = fetch;
        this.#log = log;
    }

    /**
     * @returns {Promise<{status: 'pulled', dir: string, warnings: Array<string>, problems: Array<string>, differences: Array<string>}>}
     *   warnings: what could not be brought down; problems: what a publish would refuse; differences: what a republish would change
     */
    async pull(entryId, dir) {
        if (fs.existsSync(dir)) {
            throw new PublishError(`${dir} already exists; not touching it. Choose another folder with --to.`);
        }
        const post = await this.#reader.getPost(entryId);
        if (!post) {
            throw new PublishError(`There is no entry ${entryId}.`);
        }

        fs.mkdirSync(dir, { recursive: true });
        try {
            return await this.#fill(post, dir);
        } catch (error) {
            fs.rmSync(dir, { recursive: true, force: true });
            throw error;
        }
    }

    async #fill(post, dir) {
        const options = { pinned: post.pinned, cdnBaseUrl: CDN_BASE_URL };
        const planned = buildPulledFolder(post, options);
        const downloaded = new Map();
        const warnings = [];
        for (const file of planned.files) {
            this.#log(`downloading ${file.name}`);
            const response = await this.#fetch(file.url);
            if (!response.ok) {
                warnings.push(`${file.name} could not be downloaded (HTTP ${response.status}); its links stay on the CDN.`);
                continue;
            }
            downloaded.set(file.name, Buffer.from(await response.arrayBuffer()));
        }

        const missing = new Set(planned.files.map(file => file.name).filter(name => !downloaded.has(name)));
        const folder = missing.size > 0 ? buildPulledFolder(post, { ...options, missing }) : planned;
        fs.mkdirSync(path.join(dir, 'images'));
        fs.mkdirSync(path.join(dir, 'docs'));
        for (const file of folder.files) {
            fs.writeFileSync(path.join(dir, file.path), downloaded.get(file.name));
        }
        fs.writeFileSync(path.join(dir, 'post.json'), `${JSON.stringify(folder.post, null, 2)}\n`);
        fs.writeFileSync(path.join(dir, 'intro.html'), folder.intro);
        fs.writeFileSync(path.join(dir, 'body.html'), folder.body);

        const written = readPostFolder(dir);
        const problems = validatePostFolder(written);
        const differences = problems.length > 0 ? [] : roundTripDifferences(post, post.pinned, buildPostRecord(written, {
            entryId: post.entryId,
            datePosted: written.post.datePosted,
            lastUpdated: ''
        }));
        return { status: 'pulled', dir, warnings: [...folder.warnings, ...warnings], problems, differences };
    }
}
