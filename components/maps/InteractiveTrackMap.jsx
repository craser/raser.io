// ABOUTME: A GPX track drawn on a Google map the reader can pan and zoom, with the Details drawer over its foot.
// ABOUTME: The map zooms to the track where the drawer leaves it in view, and marks the chart's point on the map.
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
    const mapBoxRef = useRef(null);
    const detailsRef = useRef(null);

    /** How far the Details drawer reaches up over the map, in pixels; none when it sits beneath the map. */
    function drawerOverlap() {
        const map = mapBoxRef.current.getBoundingClientRect();
        const drawer = detailsRef.current.getBoundingClientRect();
        return Math.max(0, map.bottom - drawer.top);
    }

    function onMapReady(dmgMap) {
        mapRef.current = dmgMap;
        dmgMap.renderTrack(track.points);
        dmgMap.zoomToBounds(track.bounds, { bottom: drawerOverlap() });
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
            <div className={styles.map} ref={mapBoxRef} data-testid="track-map">
                <BaseMap onMapReady={onMapReady}/>
            </div>
            <TrackDetails ref={detailsRef} track={track} post={post} downloadUrl={downloadUrl}
                          onPointChange={markPoint}/>
        </div>
    );
}
