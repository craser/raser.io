// ABOUTME: Tests InteractiveTrackMap: once Google Maps loads it draws the track and zooms to it, and it marks the
// ABOUTME: point the reader is on in the Details drawer's elevation chart. google-map-react is stubbed out.
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import InteractiveTrackMap from '@/components/maps/InteractiveTrackMap';
import { SITE_HEADER_ID } from '@/components/templates/SiteHeaderId';

const google = {};

jest.mock('google-map-react', () => ({
    __esModule: true,
    default: (props) => {
        google.props = props;
        return <div data-testid="google-map"/>;
    },
}));

function fakeMaps() {
    return {
        LatLng: function (lat, lng) { this.lat = lat; this.lng = lng; },
        LatLngBounds: function (sw, ne) { this.sw = sw; this.ne = ne; },
        Marker: jest.fn(function (options) {
            this.options = options;
            this.setMap = jest.fn();
        }),
        Polyline: jest.fn(function (options) {
            this.options = options;
        }),
    };
}

const POINTS = [0, 1, 2].map(i => ({
    latitude: 34 + (i / 100),
    longitude: -118,
    meters: i * 1000,
    elevation: 100 + (i * 100),
}));

const TRACK = {
    points: POINTS,
    meters: 2000,
    climbingMeters: 200,
    durationSeconds: null,
    bounds: { n: 34.02, s: 34, e: -118, w: -118.01 },
};

function renderMap() {
    render(<InteractiveTrackMap track={TRACK} post={{ entryId: 1, title: 'A ride' }}
                                downloadUrl="https://cdn.example/ride.gpx"/>);
}

function loadGoogleMaps() {
    const map = { fitBounds: jest.fn() };
    const maps = fakeMaps();
    act(() => google.props.onGoogleApiLoaded({ map, maps }));
    return { map, maps };
}

beforeEach(() => {
    delete google.props;
});

it('draws the map, with the Details drawer over it', () => {
    renderMap();
    expect(screen.getByTestId('google-map')).toBeInTheDocument();
    expect(screen.getByTestId('track-details')).toBeInTheDocument();
});

it('uses the Google Maps API internals, with the configured key', () => {
    renderMap();
    expect(google.props.yesIWantToUseGoogleMapApiInternals).toBe(true);
    expect(google.props.bootstrapURLKeys).toHaveProperty('key');
});

it('draws the track and zooms to its bounds once Google Maps loads', () => {
    renderMap();
    const { map, maps } = loadGoogleMaps();

    expect(maps.Polyline).toHaveBeenCalledTimes(1);
    const line = maps.Polyline.mock.instances[0];
    expect(line.options.path.map(p => [p.lat, p.lng])).toEqual(POINTS.map(p => [p.latitude, p.longitude]));
    const bounds = map.fitBounds.mock.calls[0][0];
    expect([bounds.sw.lat, bounds.sw.lng, bounds.ne.lat, bounds.ne.lng]).toEqual([34, -118.01, 34.02, -118]);
});

it('zooms to the track above the Details drawer, where the drawer covers the foot of the map', () => {
    renderMap();
    screen.getByTestId('track-map').getBoundingClientRect = () => ({ top: 100, bottom: 900 });
    screen.getByTestId('track-details').getBoundingClientRect = () => ({ top: 650, bottom: 876 });
    const { map } = loadGoogleMaps();

    expect(map.fitBounds.mock.calls[0][1]).toEqual({ top: 0, bottom: 250 });
});

it('zooms to the track with no padding when the drawer is beneath the map, not over it', () => {
    renderMap();
    screen.getByTestId('track-map').getBoundingClientRect = () => ({ top: 100, bottom: 600 });
    screen.getByTestId('track-details').getBoundingClientRect = () => ({ top: 600, bottom: 900 });
    const { map } = loadGoogleMaps();

    expect(map.fitBounds.mock.calls[0][1]).toEqual({ top: 0, bottom: 0 });
});

it('zooms to the track below the site header, where the header covers the top of the map', () => {
    const header = document.createElement('header');
    header.id = SITE_HEADER_ID;
    header.getBoundingClientRect = () => ({ top: 0, bottom: 90 });
    document.body.appendChild(header);
    try {
        renderMap();
        screen.getByTestId('track-map').getBoundingClientRect = () => ({ top: 0, bottom: 900 });
        screen.getByTestId('track-details').getBoundingClientRect = () => ({ top: 900, bottom: 1100 });
        const { map } = loadGoogleMaps();

        expect(map.fitBounds.mock.calls[0][1]).toEqual({ top: 90, bottom: 0 });
    } finally {
        header.remove();
    }
});

it('marks the point the reader is on in the elevation chart, one at a time', () => {
    renderMap();
    const { maps } = loadGoogleMaps();
    const chart = screen.getByTestId('elevation-chart');

    fireEvent.keyDown(chart, { key: 'Home' });
    const first = maps.Marker.mock.instances[0];
    expect([first.options.position.lat, first.options.position.lng]).toEqual([34, -118]);

    fireEvent.keyDown(chart, { key: 'End' });
    expect(first.setMap).toHaveBeenLastCalledWith(null);
    const last = maps.Marker.mock.instances[1];
    expect([last.options.position.lat, last.options.position.lng]).toEqual([34.02, -118]);

    fireEvent.blur(chart);
    expect(last.setMap).toHaveBeenLastCalledWith(null);
});

it('marks nothing before Google Maps loads', () => {
    renderMap();
    expect(() => fireEvent.keyDown(screen.getByTestId('elevation-chart'), { key: 'Home' })).not.toThrow();
});
