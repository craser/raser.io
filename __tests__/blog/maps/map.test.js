// ABOUTME: Tests DmgMap: trailhead markers are keyboard-reachable (issue #134), which Google Maps allows for a
// ABOUTME: clickable marker with a title that isn't drawn on the optimized canvas; and tracks and points are drawn.

const DmgMap = require('/blog/maps/map');

function fakeMaps() {
    return {
        LatLng: function (lat, lng) { this.lat = lat; this.lng = lng; },
        Marker: jest.fn(function (options) {
            this.options = options;
            this.setMap = jest.fn();
        }),
        Polyline: jest.fn(function (options) {
            this.options = options;
        }),
        LatLngBounds: function (sw, ne) { this.sw = sw; this.ne = ne; },
    };
}

describe('DmgMap.markLocation', () => {
    const location = { location: { lat: 34.3, lon: -119.4 }, fileName: 'coast-flyer-two.gpx' };

    it('makes a clickable, unoptimized marker, so the keyboard can reach it', () => {
        const maps = fakeMaps();
        const mark = new DmgMap({}, maps).markLocation(location);
        expect(mark.options).toMatchObject({ clickable: true, draggable: false, optimized: false });
    });

    it('titles the marker by its trail, which names it for the keyboard and screen readers', () => {
        const mark = new DmgMap({}, fakeMaps()).markLocation(location);
        expect(mark.options.title).toBe('coast flyer two');
    });

    it('prefers a trail\'s own title, when it has one', () => {
        const mark = new DmgMap({}, fakeMaps()).markLocation({ ...location, title: 'Coast Flyer' });
        expect(mark.options.title).toBe('Coast Flyer');
    });

    it('puts the marker on the map', () => {
        const map = {};
        const mark = new DmgMap(map, fakeMaps()).markLocation(location);
        expect(mark.setMap).toHaveBeenCalledWith(map);
    });
});

describe('DmgMap.renderTrack', () => {
    const points = [{ latitude: 34.1, longitude: -118.2 }, { latitude: 34.2, longitude: -118.3 }];

    it('draws the points as one line on the map, in order', () => {
        const map = {};
        const line = new DmgMap(map, fakeMaps()).renderTrack(points);
        expect(line.options.map).toBe(map);
        expect(line.options.path.map(p => [p.lat, p.lng])).toEqual([[34.1, -118.2], [34.2, -118.3]]);
    });

    it('draws in red unless given a colour', () => {
        const maps = fakeMaps();
        expect(new DmgMap({}, maps).renderTrack(points).options.strokeColor).toBe('#FF0000');
        expect(new DmgMap({}, maps).renderTrack(points, '#00FF00').options.strokeColor).toBe('#00FF00');
    });
});

describe('DmgMap.markPoint', () => {
    it('puts a marker at the point that can\'t be clicked or dragged', () => {
        const map = {};
        const mark = new DmgMap(map, fakeMaps()).markPoint({ latitude: 34.1, longitude: -118.2 });
        expect(mark.options.position).toMatchObject({ lat: 34.1, lng: -118.2 });
        expect(mark.options).toMatchObject({ clickable: false, draggable: false });
        expect(mark.setMap).toHaveBeenCalledWith(map);
    });
});

describe('DmgMap.removeMark', () => {
    it('takes the marker off the map', () => {
        const dmgMap = new DmgMap({}, fakeMaps());
        const mark = dmgMap.markPoint({ latitude: 34.1, longitude: -118.2 });
        dmgMap.removeMark(mark);
        expect(mark.setMap).toHaveBeenLastCalledWith(null);
    });
});

describe('DmgMap.zoomToBounds', () => {
    const bounds = { n: 34.3, s: 34.1, e: -118.1, w: -118.5 };

    it('fits the map to the bounds', () => {
        const map = { fitBounds: jest.fn() };
        new DmgMap(map, fakeMaps()).zoomToBounds(bounds);
        const fitted = map.fitBounds.mock.calls[0][0];
        expect([fitted.sw.lat, fitted.sw.lng, fitted.ne.lat, fitted.ne.lng]).toEqual([34.1, -118.5, 34.3, -118.1]);
    });

    it('keeps the bounds clear of padding around the map\'s edges, when given some', () => {
        const map = { fitBounds: jest.fn() };
        new DmgMap(map, fakeMaps()).zoomToBounds(bounds, { bottom: 240 });
        expect(map.fitBounds.mock.calls[0][1]).toEqual({ bottom: 240 });
    });
});
