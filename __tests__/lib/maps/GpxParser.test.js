// ABOUTME: Tests for extracting track point coordinates out of GPX documents.
// ABOUTME: Covers segment flattening, multiple tracks, ignoring non-track points, and elevation and time.

import fs from 'fs';
import path from 'path';
import { parseTracks } from '@/lib/maps/GpxParser';

const FIXTURE = fs.readFileSync(path.join(__dirname, 'fixtures/track.gpx'), 'utf8');

function gpx(body) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.0" xmlns="http://www.topografix.com/GPX/1/0">${body}</gpx>`;
}

test('reads latitude and longitude as numbers', () => {
    const tracks = parseTracks(gpx(`
        <trk><trkseg>
            <trkpt lat="34.279420367" lon="-118.682825044"></trkpt>
        </trkseg></trk>`));

    expect(tracks).toEqual([[{ latitude: 34.279420367, longitude: -118.682825044 }]]);
});

test('reads elevation in meters and time in milliseconds since the epoch', () => {
    const tracks = parseTracks(gpx(`
        <trk><trkseg>
            <trkpt lat="1" lon="2"><ele>331.3</ele><time>2007-10-14T20:53:27Z</time></trkpt>
        </trkseg></trk>`));

    expect(tracks[0][0]).toEqual({
        latitude: 1,
        longitude: 2,
        elevation: 331.3,
        time: Date.UTC(2007, 9, 14, 20, 53, 27)
    });
});

test('leaves out an elevation or time that is missing or unreadable', () => {
    const tracks = parseTracks(gpx(`
        <trk><trkseg>
            <trkpt lat="1" lon="2"><ele>331.3</ele></trkpt>
            <trkpt lat="3" lon="4"><time>2007-10-14T20:53:27Z</time></trkpt>
            <trkpt lat="5" lon="6"><ele>high</ele><time>yesterday</time></trkpt>
        </trkseg></trk>`));

    expect(tracks[0]).toEqual([
        { latitude: 1, longitude: 2, elevation: 331.3 },
        { latitude: 3, longitude: 4, time: Date.UTC(2007, 9, 14, 20, 53, 27) },
        { latitude: 5, longitude: 6 },
    ]);
});

test('reads each point its own elevation, not the next point\'s', () => {
    const tracks = parseTracks(gpx(`
        <trk><trkseg>
            <trkpt lat="1" lon="2"/>
            <trkpt lat="3" lon="4"><ele>10</ele></trkpt>
        </trkseg></trk>`));

    expect(tracks[0]).toEqual([
        { latitude: 1, longitude: 2 },
        { latitude: 3, longitude: 4, elevation: 10 },
    ]);
});

test('flattens multiple segments into a single track', () => {
    const tracks = parseTracks(gpx(`
        <trk>
            <trkseg><trkpt lat="1" lon="2"></trkpt></trkseg>
            <trkseg><trkpt lat="3" lon="4"></trkpt></trkseg>
        </trk>`));

    expect(tracks).toHaveLength(1);
    expect(tracks[0]).toHaveLength(2);
});

test('keeps separate tracks separate, in document order', () => {
    const tracks = parseTracks(gpx(`
        <trk><trkseg><trkpt lat="1" lon="2"></trkpt></trkseg></trk>
        <trk><trkseg>
            <trkpt lat="3" lon="4"></trkpt>
            <trkpt lat="5" lon="6"></trkpt>
        </trkseg></trk>`));

    expect(tracks.map(t => t.length)).toEqual([1, 2]);
    expect(tracks[0][0].latitude).toBe(1);
    expect(tracks[1][0].latitude).toBe(3);
});

test('ignores waypoints and route points outside a track', () => {
    const tracks = parseTracks(gpx(`
        <wpt lat="10" lon="20"><name>Trailhead</name></wpt>
        <rte><rtept lat="30" lon="40"></rtept></rte>
        <trk><trkseg><trkpt lat="1" lon="2"></trkpt></trkseg></trk>`));

    expect(tracks).toEqual([[{ latitude: 1, longitude: 2 }]]);
});

test('accepts lon before lat', () => {
    const tracks = parseTracks(gpx('<trk><trkseg><trkpt lon="-118.5" lat="34.5"/></trkseg></trk>'));

    expect(tracks[0][0]).toEqual({ latitude: 34.5, longitude: -118.5 });
});

test('returns no tracks for a document without any', () => {
    expect(parseTracks(gpx('<wpt lat="10" lon="20"></wpt>'))).toEqual([]);
});

test('reads every point of a real GPX export', () => {
    const tracks = parseTracks(FIXTURE);

    expect(tracks).toHaveLength(1);
    expect(tracks[0]).toHaveLength(200);
    expect(tracks[0][0]).toEqual({
        latitude: 34.279420367,
        longitude: -118.682825044,
        elevation: 331.311523,
        time: Date.UTC(2007, 9, 14, 20, 53, 27)
    });
    tracks[0].forEach(point => {
        expect(Number.isFinite(point.latitude)).toBe(true);
        expect(Number.isFinite(point.longitude)).toBe(true);
        expect(Number.isFinite(point.elevation)).toBe(true);
        expect(Number.isFinite(point.time)).toBe(true);
    });
});
