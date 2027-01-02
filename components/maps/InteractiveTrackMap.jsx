// ABOUTME: A GPX track drawn on a Google map the reader can pan and zoom, with the Details drawer over its foot.
// ABOUTME: The map zooms to the track where the drawer and site header leave it in view, and marks the chart's point.
import { useRef } from 'react';
import styles from './InteractiveTrackMap.module.scss';
import BaseMap from '@/components/maps/BaseMap';
import TrackDetails from '@/components/maps/TrackDetails';
import { SITE_HEADER_ID } from '@/components/templates/SiteHeaderId';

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

    /**
     * How far the site header reaches down over the top of the map, and the Details drawer up over its foot, in
     * pixels: none where they sit beyond the map, or there's no header.
     */
    function coveredEdges() {
        const map = mapBoxRef.current.getBoundingClientRect();
        const drawer = detailsRef.current.getBoundingClientRect();
        const header = document.getElementById(SITE_HEADER_ID)?.getBoundingClientRect();
        return {
            top: header ? Math.max(0, header.bottom - map.top) : 0,
            bottom: Math.max(0, map.bottom - drawer.top),
        };
    }

    function onMapReady(dmgMap) {
        mapRef.current = dmgMap;
        dmgMap.renderTrack(track.points);
        dmgMap.zoomToBounds(track.bounds, coveredEdges());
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
