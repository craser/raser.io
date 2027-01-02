// ABOUTME: What an interactive map of a post's GPX attachment is drawn from: the attachment, found on its post,
// ABOUTME: and the first track in its file, profiled and thinned to a point budget the browser can draw quickly.

import { parseTracks } from '@/lib/maps/GpxParser';
import { profileTrack } from '@/lib/maps/TrackProfile';
import { thinTrack } from '@/lib/maps/TrackReducer';

const GPX_FILE_NAME = /\.gpx$/i;

/** The legacy implementation drew the first track in the file, and so does this. */
const TRACK_INDEX = 0;

/** Whether the file is one an interactive map can be drawn from. */
export function isGpxFile(fileName) {
    return GPX_FILE_NAME.test(fileName);
}

/**
 * @returns the post's attachment with that file name, if it has one and it's a GPX file
 */
export function findGpxAttachment(post, fileName) {
    return (post.attachments ?? []).find(a => a.fileName === fileName && isGpxFile(a.fileName));
}

/**
 * The totals are measured over every point in the track, before it's thinned, so they don't shrink with the budget.
 *
 * @param gpx a GPX document
 * @param maxPoints the most points to keep
 * @param minDeviationMeters stop thinning once no dropped point would stray this far from the drawn line
 * @returns the profile of the file's first track (see TrackProfile), or null if it has no points
 */
export function buildTrackMap(gpx, { maxPoints, minDeviationMeters }) {
    const track = parseTracks(gpx)[TRACK_INDEX] ?? [];
    if (track.length === 0) {
        return null;
    }
    const profile = profileTrack(track);
    return { ...profile, points: thinTrack(profile.points, maxPoints, minDeviationMeters) };
}
