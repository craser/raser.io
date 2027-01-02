// ABOUTME: A GPX track drawn on a Google map the reader can pan and zoom, with the Details drawer over its foot.
// ABOUTME: The point the reader is on in the drawer's elevation chart is marked on the map.
import { useRef } from 'react';
import styles from './InteractiveTrackMap.module.scss';
import BaseMap from '@/components/maps/BaseMap';
import TrackDetails from '@/components/maps/TrackDetails';

/**
 * @param track the track's profile (see TrackMap's buildTrackMap)
 * @param post the post the GPX file is attached to: its entryId and title
 * @param downloadUrl where the GPX file itself is served
 */
export default function InteractiveTrackMap({ track, post, downloadUrl }) {
    // The DmgMap and its marker are Google Maps objects, not rendered output, so they live in refs.
    const mapRef = useRef(null);
    const markRef = useRef(null);

    function onMapReady(dmgMap) {
        mapRef.current = dmgMap;
        dmgMap.renderTrack(track.points);
        dmgMap.zoomToBounds(track.bounds);
    }

    function markPoint(point) {
        const dmgMap = mapRef.current;
        if (!dmgMap) {
            return;
        }
        if (markRef.current) {
            dmgMap.removeMark(markRef.current);
        }
        markRef.current = point ? dmgMap.markPoint(point) : null;
    }

    return (
        <div className={styles.trackMap}>
            <div className={styles.map}>
                <BaseMap onMapReady={onMapReady}/>
            </div>
            <TrackDetails track={track} post={post} downloadUrl={downloadUrl} onPointChange={markPoint}/>
        </div>
    );
}
