// ABOUTME: The Details drawer over the bottom of a track's map: the ride's time, distance and climbing, its
// ABOUTME: elevation chart, a switch between imperial and metric units, and links to the GPX file and the post.
import { forwardRef, useState } from 'react';
import styles from './TrackDetails.module.scss';
import ElevationChart from '@/components/maps/ElevationChart';
import { PostLink } from '@/components/PostLink';
import { TRACK_UNITS, formatDistance, formatDuration, formatElevation } from '@/lib/maps/TrackUnits';

function UnitsSwitch({ units, onChange }) {
    return (
        <div className={styles.units} role="group" aria-label="Units">
            {Object.values(TRACK_UNITS).map(option => (
                <button key={option.name} type="button" className={styles.unit}
                        aria-pressed={option === units} data-testid={`units-${option.name}`}
                        onClick={() => onChange(option)}>
                    {option.name}
                </button>
            ))}
        </div>
    );
}

function Figure({ label, testId, children }) {
    return (
        <tr>
            <th scope="row">{label}</th>
            <td data-testid={testId}>{children}</td>
        </tr>
    );
}

/**
 * @param track the track's profile (see TrackMap's buildTrackMap)
 * @param post the post the GPX file is attached to: its entryId and title
 * @param downloadUrl where the GPX file itself is served
 * @param onPointChange called with the point the reader is on in the elevation chart, or null
 * @param ref given the drawer's <details> element, so the map can tell how much of it the drawer covers
 */
const TrackDetails = forwardRef(function TrackDetails({ track, post, downloadUrl, onPointChange }, ref) {
    const [units, setUnits] = useState(TRACK_UNITS.imperial);

    return (
        <details open ref={ref} className={styles.drawer} data-testid="track-details">
            <summary className={styles.toggle} data-testid="track-details-toggle">Details</summary>
            <div className={styles.contents}>
                <div className={styles.chart}>
                    <ElevationChart points={track.points} units={units} onPointChange={onPointChange}/>
                </div>
                <div className={styles.facts}>
                    <table className={styles.figures}>
                        <tbody>
                            {track.durationSeconds !== null &&
                                <Figure label="Time" testId="track-duration">
                                    {formatDuration(track.durationSeconds)}
                                </Figure>
                            }
                            <Figure label="Distance" testId="track-distance">
                                {formatDistance(track.meters, units)}
                            </Figure>
                            {track.climbingMeters !== null &&
                                <Figure label="Climbing" testId="track-climbing">
                                    {formatElevation(track.climbingMeters, units)}
                                </Figure>
                            }
                        </tbody>
                    </table>
                    <UnitsSwitch units={units} onChange={setUnits}/>
                    <ul className={styles.links}>
                        <li>
                            <PostLink post={post} data-testid="track-post-link">{post.title}</PostLink>
                        </li>
                        <li>
                            <a href={downloadUrl} download data-testid="track-download">Download GPX</a>
                        </li>
                    </ul>
                </div>
            </div>
        </details>
    );
});

export default TrackDetails;
