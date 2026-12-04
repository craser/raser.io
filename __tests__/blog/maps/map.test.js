// ABOUTME: Tests DmgMap's trailhead markers (issue #134): each is keyboard-reachable, which Google Maps allows for a
// ABOUTME: clickable marker with a title that isn't drawn on the optimized canvas.

const DmgMap = require('/blog/maps/map');

function fakeMaps() {
    return {
        LatLng: function (lat, lng) { this.lat = lat; this.lng = lng; },
        Marker: jest.fn(function (options) {
            this.options = options;
            this.setMap = jest.fn();
        }),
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
