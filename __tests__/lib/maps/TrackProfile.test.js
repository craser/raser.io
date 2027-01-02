// ABOUTME: Tests for profiling a GPS track: distance along it, elapsed time, total climbing, duration and bounds.
// ABOUTME: Uses points a known distance apart along the equator, and the real GPX fixture.

import fs from 'fs';
import path from 'path';
import { parseTracks } from '@/lib/maps/GpxParser';
import { metersBetween } from '@/lib/maps/GpsMath';
import { profileTrack } from '@/lib/maps/TrackProfile';

const FIXTURE = fs.readFileSync(path.join(__dirname, 'fixtures/track.gpx'), 'utf8');

/** One thousandth of a degree of longitude along the equator, in meters. */
const STEP_METERS = metersBetween({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 0.001 });

function point(step, extra = {}) {
    return { latitude: 0, longitude: step * 0.001, ...extra };
}

test('measures the distance along the track to every point, and in all', () => {
    const profile = profileTrack([point(0), point(1), point(3)]);

    expect(profile.points.map(p => p.meters)).toEqual([0, STEP_METERS, 3 * STEP_METERS]);
    expect(profile.meters).toBeCloseTo(3 * STEP_METERS, 6);
});

test('measures the time since the start to every point, and the duration in all', () => {
    const start = Date.UTC(2020, 0, 1, 8, 0, 0);
    const profile = profileTrack([
        point(0, { time: start }),
        point(1, { time: start + 90_000 }),
        point(2, { time: start + 3_600_000 }),
    ]);

    expect(profile.points.map(p => p.seconds)).toEqual([0, 90, 3600]);
    expect(profile.durationSeconds).toBe(3600);
});

test('has no duration or elapsed times when the track has no times', () => {
    const profile = profileTrack([point(0), point(1)]);

    expect(profile.durationSeconds).toBeNull();
    profile.points.forEach(p => expect(p).not.toHaveProperty('seconds'));
});

test('adds up only the climbs, not the descents', () => {
    const profile = profileTrack([
        point(0, { elevation: 100 }),
        point(1, { elevation: 150 }),
        point(2, { elevation: 120 }),
        point(3, { elevation: 130 }),
    ]);

    expect(profile.climbingMeters).toBe(60);
});

test('climbs across a point with no elevation, from the last one that had one', () => {
    const profile = profileTrack([
        point(0, { elevation: 100 }),
        point(1),
        point(2, { elevation: 110 }),
    ]);

    expect(profile.climbingMeters).toBe(10);
});

test('has no climbing when the track has no elevations', () => {
    expect(profileTrack([point(0), point(1)]).climbingMeters).toBeNull();
});

test('bounds the track north, south, east and west', () => {
    const profile = profileTrack([
        { latitude: 34.1, longitude: -118.2 },
        { latitude: 34.3, longitude: -118.5 },
        { latitude: 34.2, longitude: -118.1 },
    ]);

    expect(profile.bounds).toEqual({ n: 34.3, s: 34.1, e: -118.1, w: -118.5 });
});

test('keeps each point\'s coordinates and elevation', () => {
    const profile = profileTrack([point(0, { elevation: 12 })]);

    expect(profile.points[0]).toEqual({ latitude: 0, longitude: 0, elevation: 12, meters: 0 });
});

test('profiles an empty track as empty', () => {
    expect(profileTrack([])).toEqual({
        points: [],
        meters: 0,
        climbingMeters: null,
        durationSeconds: null,
        bounds: null,
    });
});

test('profiles a real GPX export', () => {
    const profile = profileTrack(parseTracks(FIXTURE)[0]);

    expect(profile.points).toHaveLength(200);
    expect(profile.meters).toBeGreaterThan(0);
    expect(profile.climbingMeters).toBeGreaterThan(0);
    expect(profile.durationSeconds).toBeGreaterThan(0);
    const distances = profile.points.map(p => p.meters);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
});
