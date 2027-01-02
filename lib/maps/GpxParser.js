// ABOUTME: Extracts track points from a GPX document: their coordinates, and their elevation and time if given.
// ABOUTME: Returns one array of { latitude, longitude, elevation?, time? } points per <trk> element.

/** Matches a whole <trk> element, so waypoints and route points are left out. */
const TRACK_PATTERN = /<trk>([\s\S]*?)<\/trk>/g;

/**
 * Matches a whole <trkpt> element, self-closing or not, capturing its attribute list and, if it has one, its body.
 */
const TRACK_POINT_PATTERN = /<trkpt\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/trkpt>)/g;

const LATITUDE_PATTERN = /\blat\s*=\s*"([^"]*)"/;
const LONGITUDE_PATTERN = /\blon\s*=\s*"([^"]*)"/;
const ELEVATION_PATTERN = /<ele>([^<]*)<\/ele>/;
const TIME_PATTERN = /<time>([^<]*)<\/time>/;

/** Elevation in meters, or undefined if the point has none that can be read. */
function toElevation(body) {
    const match = ELEVATION_PATTERN.exec(body);
    const elevation = match ? Number(match[1]) : NaN;
    return Number.isFinite(elevation) ? elevation : undefined;
}

/** Time in milliseconds since the epoch, or undefined if the point has none that can be read. */
function toTime(body) {
    const match = TIME_PATTERN.exec(body);
    const time = match ? Date.parse(match[1]) : NaN;
    return Number.isFinite(time) ? time : undefined;
}

function toPoint(attributes, body = '') {
    const latitude = LATITUDE_PATTERN.exec(attributes);
    const longitude = LONGITUDE_PATTERN.exec(attributes);
    if (!latitude || !longitude) {
        return null;
    }
    const point = {
        latitude: Number(latitude[1]),
        longitude: Number(longitude[1])
    };
    const elevation = toElevation(body);
    if (elevation !== undefined) {
        point.elevation = elevation;
    }
    const time = toTime(body);
    if (time !== undefined) {
        point.time = time;
    }
    return point;
}

function toTrack(trackXml) {
    const points = [];
    for (const match of trackXml.matchAll(TRACK_POINT_PATTERN)) {
        const point = toPoint(match[1], match[2]);
        if (point && Number.isFinite(point.latitude) && Number.isFinite(point.longitude)) {
            points.push(point);
        }
    }
    return points;
}

/**
 * @param xml a GPX document
 * @returns {Array<Array<{latitude: number, longitude: number, elevation?: number, time?: number}>>} one entry per
 *          track; elevation is in meters, and time in milliseconds since the epoch
 */
export function parseTracks(xml) {
    return Array.from(xml.matchAll(TRACK_PATTERN)).map(match => toTrack(match[1]));
}
