// ABOUTME: Tests for showing a track's figures in imperial or metric units, and its durations as clock times.
// ABOUTME: Covers conversions from meters, rounding, labels, and the h:mm:ss duration format.

import { TRACK_UNITS, formatDistance, formatElevation, formatDuration } from '@/lib/maps/TrackUnits';

const { imperial, metric } = TRACK_UNITS;

test('offers imperial first, then metric', () => {
    expect(Object.keys(TRACK_UNITS)).toEqual(['imperial', 'metric']);
    expect(imperial.name).toBe('imperial');
    expect(metric.name).toBe('metric');
});

test('converts meters to miles and feet', () => {
    expect(imperial.distance.fromMeters(1609.344)).toBeCloseTo(1, 6);
    expect(imperial.elevation.fromMeters(0.3048)).toBeCloseTo(1, 6);
});

test('converts meters to kilometers and meters', () => {
    expect(metric.distance.fromMeters(1500)).toBe(1.5);
    expect(metric.elevation.fromMeters(12)).toBe(12);
});

test('shows distance to two decimal places, with its unit', () => {
    expect(formatDistance(16093.44, imperial)).toBe('10.00 mi');
    expect(formatDistance(12345, metric)).toBe('12.35 km');
});

test('shows elevation as a whole number, with its unit', () => {
    expect(formatElevation(304.8, imperial)).toBe('1000 ft');
    expect(formatElevation(123.6, metric)).toBe('124 m');
});

test('shows a duration as hours, minutes and seconds', () => {
    expect(formatDuration(0)).toBe('0:00:00');
    expect(formatDuration(65)).toBe('0:01:05');
    expect(formatDuration(3 * 3600 + 7 * 60 + 9)).toBe('3:07:09');
    expect(formatDuration(27 * 3600)).toBe('27:00:00');
});

test('rounds a duration to the nearest second', () => {
    expect(formatDuration(59.6)).toBe('0:01:00');
});
