// ABOUTME: Tests the track map page: getStaticProps finds the GPX attachment on its post, reads and profiles the
// ABOUTME: file from the CDN and revalidates on the configured interval (ISR); the page draws InteractiveTrackMap.
import fs from 'fs';
import path from 'path';
import { render } from '@testing-library/react';
import TrackMapPage, { getStaticPaths, getStaticProps } from '@/pages/archive/[postId]/maps/[fileName]';
import PostRepository from '@/lib/data/PostRepository';
import SiteConfig from '@/lib/SiteConfig';

const FIXTURE = fs.readFileSync(path.join(__dirname, '../../lib/maps/fixtures/track.gpx'), 'utf8');

const captured = {};

jest.mock('@/lib/data/PostRepository', () => {
    const repository = { getPostById: jest.fn() };
    return {
        __esModule: true,
        default: { getInstance: () => repository }
    };
});

jest.mock('@/components/templates/MapPageLayout', () => ({
    __esModule: true,
    default: ({ children }) => <div data-testid="map-page-layout">{children}</div>
}));

jest.mock('@/components/maps/InteractiveTrackMap', () => ({
    __esModule: true,
    default: (props) => {
        captured.trackMap = props;
        return <div data-testid="interactive-track-map"/>;
    }
}));

const config = new SiteConfig();
const REVALIDATE = config.getValue('staticGeneration.prerender.revalidateSeconds');
const GPX_URL = config.getValue('maps.gpxSource', { fileName: 'ride.gpx' });

function post(attachments = [{ fileName: 'ride.gpx', fileType: 'map', title: 'The ride' }]) {
    return { entryId: 3412, title: 'Over the Hump #5', intro: '<p>A long post body</p>', attachments };
}

function respondWith(status, body = '') {
    global.fetch = jest.fn(async () => ({ ok: status >= 200 && status < 300, status, text: async () => body }));
}

const params = { postId: '3412', fileName: 'ride.gpx' };

describe('Track map page', () => {
    const repository = PostRepository.getInstance();

    beforeEach(() => {
        Object.keys(captured).forEach(k => delete captured[k]);
        repository.getPostById.mockReset();
        respondWith(200, FIXTURE);
    });

    describe('rendering', () => {
        it('hands the track, its post and its download to InteractiveTrackMap', () => {
            const track = { points: [] };
            const { getByTestId } = render(
                <TrackMapPage post={{ entryId: 1, title: 'A ride' }} track={track} downloadUrl="https://cdn/ride.gpx"/>
            );
            expect(getByTestId('interactive-track-map')).not.toBeNull();
            expect(captured.trackMap).toEqual({
                post: { entryId: 1, title: 'A ride' },
                track,
                downloadUrl: 'https://cdn/ride.gpx'
            });
        });
    });

    describe('getStaticPaths', () => {
        it('prerenders nothing, rendering each map on its first request without a loading state', async () => {
            expect(await getStaticPaths()).toEqual({ paths: [], fallback: 'blocking' });
        });
    });

    describe('getStaticProps', () => {
        it('reads the GPX file from the CDN and profiles its track', async () => {
            repository.getPostById.mockResolvedValue(post());
            const { props } = await getStaticProps({ params });

            expect(repository.getPostById).toHaveBeenCalledWith('3412');
            expect(global.fetch).toHaveBeenCalledWith(GPX_URL);
            expect(props.track.points.length).toBeGreaterThan(1);
            expect(props.track.points.length).toBeLessThanOrEqual(config.getValue('maps.interactive.maxPoints'));
            expect(props.track.meters).toBeGreaterThan(0);
            expect(props.downloadUrl).toBe(GPX_URL);
        });

        it('hands on only the post\'s id and title, not its body', async () => {
            repository.getPostById.mockResolvedValue(post());
            const { props } = await getStaticProps({ params });
            expect(props.post).toEqual({ entryId: 3412, title: 'Over the Hump #5' });
        });

        it('revalidates on the configured interval', async () => {
            repository.getPostById.mockResolvedValue(post());
            const { revalidate } = await getStaticProps({ params });
            expect(revalidate).toBe(REVALIDATE);
        });

        it('is not found for a post that does not exist', async () => {
            repository.getPostById.mockResolvedValue(null);
            expect(await getStaticProps({ params })).toEqual({ notFound: true, revalidate: REVALIDATE });
            expect(global.fetch).not.toHaveBeenCalled();
        });

        it('is not found for a file the post does not have, without fetching it', async () => {
            repository.getPostById.mockResolvedValue(post([{ fileName: 'other.gpx', fileType: 'map' }]));
            expect(await getStaticProps({ params })).toEqual({ notFound: true, revalidate: REVALIDATE });
            expect(global.fetch).not.toHaveBeenCalled();
        });

        it('is not found when the CDN has no such file', async () => {
            repository.getPostById.mockResolvedValue(post());
            respondWith(404);
            expect(await getStaticProps({ params })).toEqual({ notFound: true, revalidate: REVALIDATE });
        });

        it('is not found when the file has no track in it', async () => {
            repository.getPostById.mockResolvedValue(post());
            respondWith(200, '<gpx><wpt lat="1" lon="2"/></gpx>');
            expect(await getStaticProps({ params })).toEqual({ notFound: true, revalidate: REVALIDATE });
        });

        it('lets any other CDN failure propagate, so ISR keeps serving the last good page', async () => {
            repository.getPostById.mockResolvedValue(post());
            respondWith(503);
            await expect(getStaticProps({ params })).rejects.toThrow(`Unable to read ${GPX_URL}: 503`);
        });

        it('lets a database failure propagate', async () => {
            repository.getPostById.mockRejectedValue(new Error('database down'));
            await expect(getStaticProps({ params })).rejects.toThrow('database down');
        });
    });
});
