// ABOUTME: A Google map filling its box, handed back as a DmgMap once the Maps API has loaded. The one place that
// ABOUTME: knows the map is drawn by google-map-react, and where its browser API key comes from.
import GoogleMapReact from 'google-map-react';
import SiteConfig from '@/lib/SiteConfig';

const DmgMap = require('/blog/maps/map');

/** Shown only until the map zooms to what it's drawing. */
const DEFAULT_CENTER = { lat: 0, lng: 0 };
const DEFAULT_ZOOM = 4;

/**
 * @param onMapReady called once, with a DmgMap, when the Maps API has loaded
 */
export default function BaseMap({ onMapReady, defaultCenter = DEFAULT_CENTER, defaultZoom = DEFAULT_ZOOM }) {
    const key = new SiteConfig().getValue('maps.browserApiKey');

    return (
        <GoogleMapReact
            bootstrapURLKeys={{ key }}
            defaultCenter={defaultCenter}
            defaultZoom={defaultZoom}
            yesIWantToUseGoogleMapApiInternals
            onGoogleApiLoaded={({ map, maps }) => onMapReady(new DmgMap(map, maps))}
        />
    );
}
