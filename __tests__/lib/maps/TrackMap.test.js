// ABOUTME: Tests for recognizing GPX files, finding a post's GPX attachment by file name, and for building the profiled, thinned track
// ABOUTME: an interactive map draws from a GPX document.

import fs from 'fs';
import path from 'path';
import { buildTrackMap, findGpxAttachment, isGpxFile } from '@/lib/maps/TrackMap';

const FIXTURE = fs.readFileSync(path.join(__dirname, 'fixtures/track.gpx'), 'utf8');

function gpx(body) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.0" xmlns="http://www.topografix.com/GPX/1/0">${body}</gpx>`;
}

describe('isGpxFile', () => {
    it('recognizes a .gpx file, in any case', () => {
        expect(isGpxFile('ride.gpx')).toBe(true);
        expect(isGpxFile('RIDE.GPX')).toBe(true);
    });

    it('recognizes nothing else', () => {
        expect(isGpxFile('ride.gpx.jpg')).toBe(false);
        expect(isGpxFile('notes.pdf')).toBe(false);
    });
});

describe('findGpxAttachment', () => {
    const ride = { fileName: 'ride.gpx', fileType: 'map' };
    const post = { entryId: 1, attachments: [{ fileName: 'a.jpg', fileType: 'image' }, ride] };

    it('finds the post\'s attachment with that file name', () => {
        expect(findGpxAttachment(post, 'ride.gpx')).toBe(ride);
    });

    it('finds nothing for a file the post doesn\'t have', () => {
        expect(findGpxAttachment(post, 'other.gpx')).toBeUndefined();
    });

    it('finds nothing for an attachment that isn\'t a GPX file', () => {
        expect(findGpxAttachment(post, 'a.jpg')).toBeUndefined();
    });

    it('matches the .gpx extension in any case', () => {
        const shouty = { fileName: 'RIDE.GPX', fileType: 'map' };
        expect(findGpxAttachment({ attachments: [shouty] }, 'RIDE.GPX')).toBe(shouty);
    });

    it('finds nothing for a post with no attachments', () => {
        expect(findGpxAttachment({ entryId: 1 }, 'ride.gpx')).toBeUndefined();
    });
});

describe('buildTrackMap', () => {
    it('profiles the first track in the file', () => {
        const track = buildTrackMap(gpx(`
            <trk><trkseg><trkpt lat="1" lon="2"/><trkpt lat="1" lon="2.01"/></trkseg></trk>
            <trk><trkseg><trkpt lat="50" lon="50"/></trkseg></trk>`), { maxPoints: 100, minDeviationMeters: 0 });

        expect(track.bounds).toEqual({ n: 1, s: 1, e: 2.01, w: 2 });
        expect(track.points).toHaveLength(2);
    });

    it('thins the points to the budget, keeping the totals of the whole track', () => {
        const whole = buildTrackMap(FIXTURE, { maxPoints: 1000, minDeviationMeters: 0 });
        const thinned = buildTrackMap(FIXTURE, { maxPoints: 20, minDeviationMeters: 0 });

        expect(whole.points).toHaveLength(200);
        expect(thinned.points.length).toBeLessThanOrEqual(20);
        expect(thinned.meters).toBe(whole.meters);
        expect(thinned.climbingMeters).toBe(whole.climbingMeters);
        expect(thinned.durationSeconds).toBe(whole.durationSeconds);
        expect(thinned.points[0]).toEqual(whole.points[0]);
        expect(thinned.points[thinned.points.length - 1]).toEqual(whole.points[whole.points.length - 1]);
    });

    it('is null for a file with no track points', () => {
        expect(buildTrackMap(gpx('<wpt lat="1" lon="2"/>'), { maxPoints: 100, minDeviationMeters: 0 })).toBeNull();
        expect(buildTrackMap(gpx('<trk><trkseg></trkseg></trk>'), { maxPoints: 100, minDeviationMeters: 0 })).toBeNull();
    });
});
