// ABOUTME: Wraps a PostDao with a localStorage-backed LRU cache of posts and their next/prev relations.
// ABOUTME: Cached posts expire after the site's revalidate interval, so edits reach readers on the same schedule as ISR pages.

/**
 * Wrapper around a (Raw)PostDao that uses localStorage as a cache.
 */
import LruCache from '@/lib/cache/LruCache'
import SiteConfig from '@/lib/SiteConfig'

export default class CachingPostDao {
    #dao = null;
    #cache;

    constructor(dao) {
        this.#dao = dao;
        const maxAgeMs = new SiteConfig().getValue('staticGeneration.prerender.revalidateSeconds') * 1000;
        this.#cache = new LruCache(100, { maxAgeMs }); // TODO: replace this capacity with some reasoned-out number/logic
    }

    #hit(id) {
        console.debug(`Cache HIT for ${id}`);
    }

    #miss(id) {
        console.debug(`Cache MISS for ${id}`);
    }

    /**
     * Caches a post handed in from elsewhere (such as one loaded on the server) so that its
     * next/prev relations can be recorded. A post that is already cached keeps its entry, and
     * with it the relations already recorded for it.
     */
    #cacheIfAbsent(post) {
        if (!this.#cache.get(post.entryId)) {
            this.#cache.put(post.entryId, post);
        }
    }

    async getLatestPost() {
        let post = await this.#dao.getLatestPost();
        this.#cache.put(post.entryId, post);
        return post;
    }

    async getPostById(id) {
        let post = this.#cache.get(id);
        if (!post) {
            this.#miss(id);
            post = await this.#dao.getPostById(id);
            this.#cache.put(post.entryId, post);
        } else {
            this.#hit(id);
        }
        return post;
    }

    async getNextPost(prev) {
        let meta = this.#cache.getMeta(prev.entryId);
        if (meta.next) {
            return await this.getPostById(meta.next);
        } else {
            let next = await this.#dao.getNextPost(prev);
            if (next) {
                this.#cacheIfAbsent(prev);
                this.#cache.put(next.entryId, next);
                this.#cache.setMeta(next.entryId, { prev: prev.entryId });
                this.#cache.setMeta(prev.entryId, { next: next.entryId });
            }
            return next;
        }
    }

    async getPrevPost(next) {
        let meta = this.#cache.getMeta(next.entryId);
        if (meta.prev) {
            return await this.getPostById(meta.prev);
        } else {
            let prev = await this.#dao.getPrevPost(next);
            if (prev) {
                this.#cacheIfAbsent(next);
                this.#cache.put(prev.entryId, prev);
                this.#cache.setMeta(next.entryId, { prev: prev.entryId });
                this.#cache.setMeta(prev.entryId, { next: next.entryId });
            }
            return prev;
        }
    }

    /**
     * Caches the posts. Unless the page leaves a post out (options.excludeEntryId), also records
     * the next/prev relations between them: a page that leaves one out has a gap where it sits in
     * the timeline, so its posts are not necessarily neighbours.
     */
    async getEntries(page, pageSize, options = {}) {
        let posts = await this.#dao.getEntries(page, pageSize, options);
        posts.forEach((p, i) => {
            this.#cache.put(p.entryId, p); // cache the entry;
            if ((options.excludeEntryId === undefined || options.excludeEntryId === null) && posts[i + 1]) {
                let prev = posts[i + 1]; // previous in TIME, presented in reverse-chronological order
                this.#cache.setMeta(p.entryId, { prev: prev.entryId });
                this.#cache.setMeta(prev.entryId, { next: p.entryId });
            }
        });
        return posts;
    }

    /**
     * Caches the posts, but records no next/prev relations between them: posts sharing a tag
     * are not neighbours in the full timeline.
     */
    async getEntriesByTag(tag, page, pageSize) {
        let posts = await this.#dao.getEntriesByTag(tag, page, pageSize);
        posts.forEach(p => this.#cache.put(p.entryId, p));
        return posts;
    }

    async getSearchStubs(numEntries = 1000) {
        return this.#dao.getSearchStubs(numEntries);
    }
}
