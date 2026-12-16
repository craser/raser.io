// ABOUTME: Reads blog entries, with their attachments and tags, from the database.
// ABOUTME: Returns the JSON shape the blog's client code expects; reach it via PostRepository.getInstance().

import Database from '@/lib/data/Database';
import { toSearchStub } from '@/lib/search/SearchStub';

/**
 * Posts are presented newest first. Several entries share a timestamp, so entryId
 * breaks ties and keeps ordering - and therefore next/prev - stable.
 */
const POST_ORDER = 'date_posted DESC, entry_id ASC';

const POST_COLUMNS = `
    entry_id,
    allow_comments,
    body,
    to_char(date_posted, 'YYYY-MM-DD HH24:MI:SS.US') AS date_posted,
    image_file_name,
    image_file_type,
    intro,
    to_char(last_updated, 'YYYY-MM-DD HH24:MI:SS.US') AS last_updated,
    syndicate,
    title,
    user_id,
    user_name,
    via_text,
    via_title,
    via_url`;

const ATTACHMENT_COLUMNS = `
    attachment_id,
    activity_id,
    to_char(date_posted, 'YYYY-MM-DD HH24:MI:SS.US') AS date_posted,
    to_char(date_taken, 'YYYY-MM-DD HH24:MI:SS.US') AS date_taken,
    description,
    entry_id,
    file_name,
    file_type,
    is_gallery_image,
    mime_type,
    title,
    user_id,
    user_name`;

/** blog_entries.image_file_type holds the ordinal; callers expect the name. */
const IMAGE_FILE_TYPES = { 0: 'map', 1: 'image', 2: 'document' };

/** entry_id is a 32-bit column, so anything outside that range cannot match a row. */
const MAX_ENTRY_ID = 2147483647;

export default class PostRepository {
    static #instance = null;

    #database;

    static getInstance() {
        if (!PostRepository.#instance) {
            PostRepository.#instance = new PostRepository();
        }
        return PostRepository.#instance;
    }

    constructor(database = Database.getInstance()) {
        this.#database = database;
    }

    /**
     * Coerces a caller-supplied id to an integer, or null when it could never match a row.
     */
    #toEntryId(id) {
        const parsed = Number.parseInt(id, 10);
        if (Number.isNaN(parsed) || Math.abs(parsed) > MAX_ENTRY_ID) {
            return null;
        }
        return parsed;
    }

    #toPost(row) {
        return {
            entryId: row.entry_id,
            allowComments: row.allow_comments,
            body: row.body,
            datePosted: row.date_posted,
            imageFileName: row.image_file_name,
            imageFileType: IMAGE_FILE_TYPES[row.image_file_type] ?? row.image_file_type,
            intro: row.intro,
            lastUpdated: row.last_updated,
            syndicate: row.syndicate,
            title: row.title,
            userId: row.user_id,
            userName: row.user_name,
            viaText: row.via_text,
            viaTitle: row.via_title,
            viaUrl: row.via_url,
            attachments: [],
            tags: [],
        };
    }

    #toAttachment(row) {
        return {
            attachmentId: row.attachment_id,
            activityId: row.activity_id,
            datePosted: row.date_posted,
            dateTaken: row.date_taken,
            description: row.description,
            entryId: row.entry_id,
            fileName: row.file_name,
            fileType: row.file_type,
            isGalleryImage: row.is_gallery_image,
            mimeType: row.mime_type,
            title: row.title,
            userId: row.user_id,
            userName: row.user_name,
        };
    }

    /**
     * Loads the attachments and tags for the given posts and hangs them off their entries.
     */
    async #attachTo(posts) {
        if (posts.length === 0) {
            return posts;
        }
        const entryIds = posts.map(p => p.entryId);
        const postsById = new Map(posts.map(p => [p.entryId, p]));
        const [attachmentRows, tagRows] = await Promise.all([
            this.#database.query(
                `SELECT ${ATTACHMENT_COLUMNS} FROM attachments WHERE entry_id = ANY($1) ORDER BY attachment_id ASC`,
                [entryIds]
            ),
            this.#database.query(
                `SELECT tag_links.object_id AS entry_id, tags.name
                 FROM tag_links JOIN tags ON tags.tag_id = tag_links.tag_id
                 WHERE tag_links.object_id = ANY($1)
                 ORDER BY tags.name ASC`,
                [entryIds]
            ),
        ]);
        attachmentRows.forEach(row => {
            postsById.get(row.entry_id)?.attachments.push(this.#toAttachment(row));
        });
        tagRows.forEach(row => {
            postsById.get(row.entry_id)?.tags.push(row.name);
        });
        return posts;
    }

    async #selectPosts(where, params, order = POST_ORDER, limit = null) {
        const clauses = [`SELECT ${POST_COLUMNS} FROM blog_entries`];
        if (where) {
            clauses.push(`WHERE ${where}`);
        }
        clauses.push(`ORDER BY ${order}`);
        if (limit !== null) {
            clauses.push(limit);
        }
        const rows = await this.#database.query(clauses.join(' '), params);
        return this.#attachTo(rows.map(row => this.#toPost(row)));
    }

    /**
     * Returns one zero-indexed page of posts, newest first. With excludeEntryId, that post is left
     * out; the pages are otherwise cut from the remaining posts. The caller names the post (rather
     * than this method deciding which is pinned) so a cached page and the pinned post it was
     * rendered around cannot disagree.
     */
    async getEntries(page = 0, pageSize = 10, { excludeEntryId = null } = {}) {
        const entryId = excludeEntryId === null ? null : this.#toEntryId(excludeEntryId);
        if (entryId === null) {
            return this.#selectPosts(null, [pageSize, page * pageSize], POST_ORDER, 'LIMIT $1 OFFSET $2');
        }
        return this.#selectPosts('entry_id <> $3', [pageSize, page * pageSize, entryId], POST_ORDER, 'LIMIT $1 OFFSET $2');
    }

    /**
     * Returns the pinned post - the newest post flagged pinned - or null if none is.
     */
    async getPinnedPost() {
        const posts = await this.#selectPosts('pinned', [], POST_ORDER, 'LIMIT 1');
        return posts[0] ?? null;
    }

    /**
     * Returns one zero-indexed page of the posts carrying the named tag, newest first.
     */
    async getEntriesByTag(tag, page = 0, pageSize = 10) {
        return this.#selectPosts(
            `entry_id IN (SELECT tag_links.object_id FROM tag_links
                          JOIN tags ON tags.tag_id = tag_links.tag_id
                          WHERE tags.name = $3)`,
            [pageSize, page * pageSize, tag],
            POST_ORDER,
            'LIMIT $1 OFFSET $2'
        );
    }

    async getPostById(id) {
        const entryId = this.#toEntryId(id);
        if (entryId === null) {
            return null;
        }
        const posts = await this.#selectPosts('entry_id = $1', [entryId]);
        return posts[0] ?? null;
    }

    /**
     * Returns the chronologically newer neighbour - the post just ahead of this one
     * in the newest-first ordering - or null if this is already the newest.
     */
    async getNextPost(id) {
        return this.#adjacentPost(id, '>', '<', 'date_posted ASC, entry_id DESC');
    }

    /**
     * Returns the chronologically older neighbour, or null if this is already the oldest.
     */
    async getPrevPost(id) {
        return this.#adjacentPost(id, '<', '>', POST_ORDER);
    }

    /**
     * Walks one step through the newest-first ordering from the given post.
     *
     * @param dateComparison {string} how the neighbour's date_posted relates to the anchor's
     * @param tieComparison {string} how the neighbour's entry_id relates when the dates match
     * @param order {string} ordering that puts the closest neighbour first
     */
    async #adjacentPost(id, dateComparison, tieComparison, order) {
        const entryId = this.#toEntryId(id);
        if (entryId === null) {
            return null;
        }
        // The anchor columns are aliased so they cannot collide with the ones being selected.
        const rows = await this.#database.query(
            `WITH anchor AS (
                 SELECT date_posted AS anchor_date, entry_id AS anchor_entry_id
                 FROM blog_entries WHERE entry_id = $1
             )
             SELECT ${POST_COLUMNS}
             FROM blog_entries, anchor
             WHERE date_posted ${dateComparison} anchor_date
                OR (date_posted = anchor_date AND entry_id ${tieComparison} anchor_entry_id)
             ORDER BY ${order}
             LIMIT 1`,
            [entryId]
        );
        if (rows.length === 0) {
            return null;
        }
        const [post] = await this.#attachTo([this.#toPost(rows[0])]);
        return post;
    }

    /**
     * Returns compact stubs (see toSearchStub) for the client-side search index, newest first:
     * every post, or only the newest numEntries when a count is given. Reads only the columns a
     * stub is built from, and no attachments or tags.
     */
    async getSearchStubs(numEntries) {
        const limited = Number.isInteger(numEntries);
        const rows = await this.#database.query(
            `SELECT entry_id, title, intro, body,
                    to_char(date_posted, 'YYYY-MM-DD HH24:MI:SS.US') AS date_posted
             FROM blog_entries ORDER BY ${POST_ORDER}${limited ? ' LIMIT $1' : ''}`,
            limited ? [numEntries] : []
        );
        return rows.map(row => toSearchStub({
            entryId: row.entry_id,
            title: row.title,
            intro: row.intro,
            body: row.body,
            datePosted: row.date_posted,
        }));
    }
}
