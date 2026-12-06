// ABOUTME: Guards the props LogEntries hands to ReadPostView for each list entry, and its page loading.
// ABOUTME: List entries render without next/prev navigation; reaching the bottom, or the "Load more posts" button, loads
// ABOUTME: the next page, and a status line tells screen readers what loaded (#132).
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import LogEntries from '@/components/LogEntries';

const mockReadPostViewProps = [];

jest.mock('@/components/ReadPostView', () => {
    return function MockReadPostView(props) {
        mockReadPostViewProps.push(props);
        // Like the real post: an <article> whose first link is its title, to the post. Its text may link to other posts.
        return <article data-testid={`mock-read-post-view-${props.post.entryId}`}>
            <a href={`/archive/${props.post.entryId}`}>{props.post.title || props.post.entryId}</a>
            {props.post.linksTo && <a href={`/archive/${props.post.linksTo}`}>an older post</a>}
        </article>;
    };
});

jest.mock('@/components/PinnedPost', () => ({
    __esModule: true,
    default: ({ children }) => <div data-testid="pinned-post">{children}</div>
}));

jest.mock('@/components/analytics/AnalyticsProvider', () => ({
    useAnalytics: () => ({ firePageView: jest.fn(), fireReferrer: jest.fn() })
}));

const mockPostDao = {
    getEntries: jest.fn(),
    getEntriesByTag: jest.fn()
};

jest.mock('@/components/api/DataProvider', () => ({
    useDataContext: () => ({
        getPostDao: () => mockPostDao
    })
}));

const mockEntries = [{ entryId: 'DUMMY_ENTRY_ID', title: 'DUMMY_TITLE' }];

describe('LogEntries', () => {
    beforeEach(() => {
        mockReadPostViewProps.length = 0;
        mockPostDao.getEntries.mockReset().mockResolvedValue([]);
        mockPostDao.getEntriesByTag.mockReset().mockResolvedValue([]);
        global.IntersectionObserver = class {
            observe() {}
            disconnect() {}
        };
    });

    /** An IntersectionObserver that reports the page bottom as visible as soon as it is observed. */
    function scrollToBottomOnObserve() {
        global.IntersectionObserver = class {
            constructor(callback) {
                this.callback = callback;
            }
            observe() {
                this.callback([{ isIntersecting: true }]);
            }
            disconnect() {}
        };
    }

    /** An IntersectionObserver the test triggers by hand; returns the instances it creates. */
    function controllableObserver() {
        const instances = [];
        global.IntersectionObserver = class {
            constructor(callback) {
                this.callback = callback;
                this.observed = [];
                this.disconnected = false;
                instances.push(this);
            }
            observe(element) {
                this.observed.push(element);
                this.disconnected = false;
            }
            disconnect() {
                this.disconnected = true;
            }
            reachBottom() {
                this.callback([{ isIntersecting: true }]);
            }
        };
        return instances;
    }

    function liveObserver(instances) {
        return instances.filter(o => !o.disconnected && o.observed.length > 0).pop();
    }

    it('loads the next page each time the reader reaches the bottom', async () => {
        const observers = controllableObserver();
        mockPostDao.getEntries
            .mockResolvedValueOnce([{ entryId: 'PAGE_0' }])
            .mockResolvedValueOnce([{ entryId: 'PAGE_1' }]);
        const { findByTestId } = render(<LogEntries initialPage={0} pageSize={1}/>);

        await act(async () => liveObserver(observers).reachBottom());
        expect(await findByTestId('mock-read-post-view-PAGE_0')).toBeInTheDocument();
        await act(async () => liveObserver(observers).reachBottom());
        expect(await findByTestId('mock-read-post-view-PAGE_1')).toBeInTheDocument();

        expect(mockPostDao.getEntries.mock.calls).toEqual([[0, 1, { excludeEntryId: null }], [1, 1, { excludeEntryId: null }]]);
    });

    it('does not request another page while one is still loading', async () => {
        const observers = controllableObserver();
        let finishLoading;
        mockPostDao.getEntries.mockReturnValueOnce(new Promise(resolve => { finishLoading = resolve; }));
        render(<LogEntries initialPage={0} pageSize={30}/>);

        await act(async () => liveObserver(observers).reachBottom());
        await act(async () => liveObserver(observers).reachBottom());
        expect(mockPostDao.getEntries).toHaveBeenCalledTimes(1);

        await act(async () => finishLoading([]));
    });

    it('observes the bottom of the list, and stops when unmounted', () => {
        const observers = controllableObserver();
        const { unmount } = render(<LogEntries initialPage={0} pageSize={30}/>);
        expect(liveObserver(observers)).toBeDefined();

        unmount();
        expect(observers.every(o => o.disconnected)).toBe(true);
    });

    it('renders a ReadPostView for each entry', () => {
        const { getByTestId } = render(<LogEntries initialEntries={mockEntries} pageSize={10}/>);
        expect(getByTestId('mock-read-post-view-DUMMY_ENTRY_ID')).toBeInTheDocument();
    });

    it('marks the bottom of the list, which it watches to load the next page', () => {
        const observers = controllableObserver();
        const { getByTestId } = render(<LogEntries initialEntries={mockEntries} pageSize={1}/>);
        expect(liveObserver(observers).observed).toContain(getByTestId('listing-bottom'));
    });

    it('renders list entries without next/prev navigation', () => {
        render(<LogEntries initialEntries={mockEntries} pageSize={10}/>);
        expect(mockReadPostViewProps[0].showNextPrev).toBe(false);
    });

    it('crops title images to the 3:2 box unless asked to keep their own shape', () => {
        const pinned = { entryId: 'PINNED', title: 'Pinned' };
        render(<LogEntries initialEntries={mockEntries} pinnedPost={pinned} pageSize={10}/>);
        expect(mockReadPostViewProps.every(p => !p.naturalTitleImage)).toBe(true);

        mockReadPostViewProps.length = 0;
        render(<LogEntries initialEntries={mockEntries} pinnedPost={pinned} pageSize={10} naturalTitleImages={true}/>);
        expect(mockReadPostViewProps.length).toBe(2);
        expect(mockReadPostViewProps.every(p => p.naturalTitleImage === true)).toBe(true);
    });

    it('loads pages of all posts when given no tag', async () => {
        scrollToBottomOnObserve();
        render(<LogEntries initialPage={0} pageSize={30}/>);
        await waitFor(() => expect(mockPostDao.getEntries).toHaveBeenCalledWith(0, 30, { excludeEntryId: null }));
        expect(mockPostDao.getEntriesByTag).not.toHaveBeenCalled();
    });

    describe('with a pinned post', () => {
        const pinned = { entryId: 'PINNED', title: 'Pinned' };

        it('renders the pinned post first, alone in the pinned wrapper', () => {
            const { getAllByTestId, getByTestId } = render(
                <LogEntries initialEntries={mockEntries} pinnedPost={pinned} pageSize={10}/>);
            const wrapper = getByTestId('pinned-post');
            expect(wrapper).toContainElement(getByTestId('mock-read-post-view-PINNED'));
            expect(getAllByTestId(/^mock-read-post-view-/).map(e => e.dataset.testid))
                .toEqual(['mock-read-post-view-PINNED', 'mock-read-post-view-DUMMY_ENTRY_ID']);
            expect(wrapper).not.toContainElement(getByTestId('mock-read-post-view-DUMMY_ENTRY_ID'));
        });

        it('renders the pinned post without next/prev navigation', () => {
            render(<LogEntries initialEntries={mockEntries} pinnedPost={pinned} pageSize={10}/>);
            expect(mockReadPostViewProps.find(p => p.post.entryId === 'PINNED').showNextPrev).toBe(false);
        });

        it('loads further pages excluding the pinned post', async () => {
            scrollToBottomOnObserve();
            render(<LogEntries initialEntries={mockEntries} initialPage={1} pinnedPost={pinned} pageSize={1}/>);
            await waitFor(() => expect(mockPostDao.getEntries).toHaveBeenCalledWith(1, 1, { excludeEntryId: 'PINNED' }));
        });
    });

    it('renders no pinned wrapper without a pinned post', () => {
        const { queryByTestId } = render(<LogEntries initialEntries={mockEntries} pageSize={10}/>);
        expect(queryByTestId('pinned-post')).toBeNull();
    });

    it('loads pages of the tag\'s posts when given a tag', async () => {
        scrollToBottomOnObserve();
        mockPostDao.getEntriesByTag.mockResolvedValue([{ entryId: 'DUMMY_TAGGED_ENTRY_ID' }]);
        const { findByTestId } = render(<LogEntries tag="DUMMY_TAG" initialPage={0} pageSize={30}/>);
        expect(await findByTestId('mock-read-post-view-DUMMY_TAGGED_ENTRY_ID')).toBeInTheDocument();
        expect(mockPostDao.getEntriesByTag).toHaveBeenCalledWith('DUMMY_TAG', 0, 30);
        expect(mockPostDao.getEntries).not.toHaveBeenCalled();
    });

    describe('the bottom of the listing', () => {
        it('ends the finished list with a "• • •" hidden from screen readers (#128)', async () => {
            const { findByText } = render(<LogEntries initialEntries={mockEntries} initialPage={1} pageSize={30}/>);
            expect((await findByText('• • •')).closest('[aria-hidden="true"]')).not.toBeNull();
        });

        it('says the next page is loading, once: the spinner is only for show', async () => {
            mockPostDao.getEntries.mockReturnValue(new Promise(() => {}));
            scrollToBottomOnObserve();
            render(<LogEntries initialPage={0} pageSize={30}/>);
            await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Loading more posts'));
            expect(screen.getAllByRole('status')).toHaveLength(1);
        });
    });

    describe('loading more posts (#132)', () => {
        const page = (...ids) => ids.map(id => ({ entryId: id, title: `Title ${id}` }));

        it('offers a "Load more posts" button', () => {
            render(<LogEntries initialEntries={mockEntries} initialPage={1} pageSize={1}/>);
            expect(screen.getByRole('button', { name: 'Load more posts' })).toBeInTheDocument();
        });

        it('loads the next page from the button, and moves focus to the first new post', async () => {
            mockPostDao.getEntries.mockResolvedValueOnce(page('NEW_1', 'NEW_2'));
            render(<LogEntries initialEntries={page('OLD_1', 'OLD_2')} initialPage={1} pageSize={2}/>);
            await userEvent.click(screen.getByRole('button', { name: 'Load more posts' }));

            expect(mockPostDao.getEntries).toHaveBeenCalledWith(1, 2, { excludeEntryId: null });
            expect(await screen.findByTestId('mock-read-post-view-NEW_2')).toBeInTheDocument();
            expect(screen.getByRole('link', { name: 'Title NEW_1' })).toHaveFocus();
        });

        it('focuses the new post\'s own title, even when an earlier post links to it', async () => {
            mockPostDao.getEntries.mockResolvedValueOnce(page('NEW_1', 'NEW_2'));
            const earlier = [{ entryId: 'OLD_1', title: 'Title OLD_1', linksTo: 'NEW_1' }, { entryId: 'OLD_2', title: 'Title OLD_2' }];
            render(<LogEntries initialEntries={earlier} initialPage={1} pageSize={2}/>);
            await userEvent.click(screen.getByRole('button', { name: 'Load more posts' }));

            expect(await screen.findByTestId('mock-read-post-view-NEW_2')).toBeInTheDocument();
            expect(screen.getByRole('link', { name: 'Title NEW_1' })).toHaveFocus();
        });

        it('can be used from the keyboard', async () => {
            mockPostDao.getEntries.mockResolvedValueOnce(page('NEW_1'));
            render(<LogEntries initialEntries={mockEntries} initialPage={1} pageSize={1}/>);
            screen.getByRole('button', { name: 'Load more posts' }).focus();
            await userEvent.keyboard('{Enter}');
            expect(await screen.findByTestId('mock-read-post-view-NEW_1')).toBeInTheDocument();
        });

        it('leaves focus alone when scrolling loads the page', async () => {
            const observers = controllableObserver();
            mockPostDao.getEntries.mockResolvedValueOnce(page('NEW_1'));
            render(<LogEntries initialEntries={mockEntries} initialPage={1} pageSize={1}/>);
            await act(async () => liveObserver(observers).reachBottom());
            expect(await screen.findByTestId('mock-read-post-view-NEW_1')).toBeInTheDocument();
            expect(document.body).toHaveFocus();
        });

        it('says how many posts loaded', async () => {
            const observers = controllableObserver();
            mockPostDao.getEntries.mockResolvedValueOnce(page('A', 'B')).mockResolvedValueOnce(page('C'));
            render(<LogEntries initialEntries={page('OLD_1', 'OLD_2')} initialPage={1} pageSize={2}/>);
            const status = screen.getByRole('status');
            expect(status).toBeEmptyDOMElement();

            await act(async () => liveObserver(observers).reachBottom());
            await waitFor(() => expect(status).toHaveTextContent('2 more posts loaded'));
        });

        it('shows the spinner, not the button, while a page loads', async () => {
            mockPostDao.getEntries.mockReturnValue(new Promise(() => {}));
            render(<LogEntries initialEntries={mockEntries} initialPage={1} pageSize={1}/>);
            await userEvent.click(screen.getByRole('button', { name: 'Load more posts' }));
            expect(screen.queryByRole('button', { name: 'Load more posts' })).toBeNull();
            expect(screen.getByRole('status')).toHaveTextContent('Loading more posts');
        });

        it('stops at the last page: no button, no more requests, and says so', async () => {
            const observers = controllableObserver();
            mockPostDao.getEntries.mockResolvedValueOnce(page('LAST'));
            render(<LogEntries initialEntries={page('OLD_1', 'OLD_2')} initialPage={1} pageSize={2}/>);

            await act(async () => liveObserver(observers).reachBottom());
            await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('1 more post loaded. No more posts.'));
            expect(screen.queryByRole('button', { name: 'Load more posts' })).toBeNull();

            const observer = liveObserver(observers);
            if (observer) {
                await act(async () => observer.reachBottom());
            }
            expect(mockPostDao.getEntries).toHaveBeenCalledTimes(1);
        });

        it('offers no button when the first page was already the last', () => {
            render(<LogEntries initialEntries={mockEntries} initialPage={1} pageSize={10}/>);
            expect(screen.queryByRole('button', { name: 'Load more posts' })).toBeNull();
        });
    });
});
