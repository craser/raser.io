// ABOUTME: The units a track's figures can be shown in, imperial or metric, each converting from meters.
// ABOUTME: Also formats distances, elevations and durations for display.

const FEET_PER_METER = 3.28084;
const METERS_PER_MILE = 1609.344;

/** Keyed by name, in the order they're offered. */
export const TRACK_UNITS = {
    imperial: {
        name: 'imperial',
        distance: { label: 'mi', fromMeters: meters => meters / METERS_PER_MILE },
        elevation: { label: 'ft', fromMeters: meters => meters * FEET_PER_METER },
    },
    metric: {
        name: 'metric',
        distance: { label: 'km', fromMeters: meters => meters / 1000 },
        elevation: { label: 'm', fromMeters: meters => meters },
    },
};

export function formatDistance(meters, units) {
    return `${units.distance.fromMeters(meters).toFixed(2)} ${units.distance.label}`;
}

export function formatElevation(meters, units) {
    return `${Math.round(units.elevation.fromMeters(meters))} ${units.elevation.label}`;
}

function pad(n) {
    return String(n).padStart(2, '0');
}

/** h:mm:ss, with as many hours as it takes. */
export function formatDuration(seconds) {
    const total = Math.round(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    return `${hours}:${pad(minutes)}:${pad(total % 60)}`;
}
