// ABOUTME: Profiles a GPS track: how far along it, and how long into it, each point is, plus the track's totals.
// ABOUTME: Totals are its distance, climbing and duration; its bounds are what a map zooms to.

import { metersBetween } from '@/lib/maps/GpsMath';

/** Each point, with the meters along the track to it and, if the track has times, the seconds since its start. */
function profilePoints(track) {
    const startTime = track[0]?.time;
    let meters = 0;
    return track.map((point, i) => {
        if (i > 0) {
            meters += metersBetween(track[i - 1], point);
        }
        const profiled = { latitude: point.latitude, longitude: point.longitude, meters };
        if (point.elevation !== undefined) {
            profiled.elevation = point.elevation;
        }
        if (startTime !== undefined && point.time !== undefined) {
            profiled.seconds = (point.time - startTime) / 1000;
        }
        return profiled;
    });
}

/** The total of every rise in elevation, or null if no point has one. A point with no elevation is skipped. */
function climbingMeters(track) {
    const elevations = track.map(p => p.elevation).filter(e => e !== undefined);
    if (elevations.length === 0) {
        return null;
    }
    return elevations.reduce((total, elevation, i) => {
        const rise = i > 0 ? elevation - elevations[i - 1] : 0;
        return rise > 0 ? total + rise : total;
    }, 0);
}

/** Seconds from the first point with a time to the last, or null if there are no times. */
function durationSeconds(track) {
    const times = track.map(p => p.time).filter(t => t !== undefined);
    if (times.length === 0) {
        return null;
    }
    return (times[times.length - 1] - times[0]) / 1000;
}

function bounds(track) {
    if (track.length === 0) {
        return null;
    }
    const latitudes = track.map(p => p.latitude);
    const longitudes = track.map(p => p.longitude);
    return {
        n: Math.max(...latitudes),
        s: Math.min(...latitudes),
        e: Math.max(...longitudes),
        w: Math.min(...longitudes),
    };
}

/**
 * @param track array of { latitude, longitude, elevation?, time? } points, as GpxParser reads them
 * @returns {{
 *     points: Array<{latitude: number, longitude: number, elevation?: number, meters: number, seconds?: number}>,
 *     meters: number,
 *     climbingMeters: number|null,
 *     durationSeconds: number|null,
 *     bounds: {n: number, s: number, e: number, w: number}|null
 * }} climbing and duration are null when the track has no elevations or times; bounds is null for an empty track
 */
export function profileTrack(track) {
    const points = profilePoints(track);
    return {
        points,
        meters: points.length > 0 ? points[points.length - 1].meters : 0,
        climbingMeters: climbingMeters(track),
        durationSeconds: durationSeconds(track),
        bounds: bounds(track),
    };
}
