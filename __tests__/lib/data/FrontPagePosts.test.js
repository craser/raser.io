// ABOUTME: Tests arrangeFrontPage: the hero is the newest post, and "Previously" holds at most five posts
// ABOUTME: with the pinned post first and never repeated.

import { arrangeFrontPage } from '@/lib/data/FrontPagePosts';

const e = (n) => ({ entryId: n });
const entries = [1, 2, 3, 4, 5, 6].map(e);

describe('arrangeFrontPage', () => {
    it('splits the newest post from the next five when nothing is pinned', () => {
        expect(arrangeFrontPage(entries, null)).toEqual({
            latestPost: e(1), pinnedPost: null, recentPosts: [2, 3, 4, 5, 6].map(e)
        });
    });

    it('drops the pin when it is the newest post', () => {
        expect(arrangeFrontPage(entries, e(1))).toEqual({
            latestPost: e(1), pinnedPost: null, recentPosts: [2, 3, 4, 5, 6].map(e)
        });
    });

    it('removes a pin that is among the next five from the recent posts', () => {
        expect(arrangeFrontPage(entries, e(3))).toEqual({
            latestPost: e(1), pinnedPost: e(3), recentPosts: [2, 4, 5, 6].map(e)
        });
    });

    it('keeps an older pin and shortens the recent posts to four', () => {
        expect(arrangeFrontPage(entries, e(99))).toEqual({
            latestPost: e(1), pinnedPost: e(99), recentPosts: [2, 3, 4, 5].map(e)
        });
    });

    it('handles no entries', () => {
        expect(arrangeFrontPage([], e(99))).toEqual({
            latestPost: null, pinnedPost: e(99), recentPosts: []
        });
    });
});
