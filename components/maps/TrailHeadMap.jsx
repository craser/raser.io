// ABOUTME: Google map of trailheads: a marker per trail, and a card for each marker the reader clicks.
// ABOUTME: Trail locations come from TrailMapLocations.json; BaseMap draws the map and hands back a DmgMap.
import styles from './TrailHeadMap.module.scss'
import { Fragment, useEffect, useRef, useState } from "react";
import TrailHeadCard from "@/components/maps/TrailHeadCard";
import BaseMap from "@/components/maps/BaseMap";

const JSON_DATA = require('./TrailMapLocations.json'); // FIXME: Load from BACK END

export default function TrailHeadMap() {
    const DEFAULT_CENTER = {
        "lat": 36.395806,
        "lng": -118.673095
    };
    const DEFAULT_ZOOM = 7;

    let [dataLoaded, setDataLoaded] = useState(false);
    let [locations, setLocations] = useState([]);
    let [bounds, setBounds] = useState({});
    let [mapApiLoaded, setMapApiLoaded] = useState(false);
    let [dmgMap, setDmgMap] = useState(null);
    let [expandedTrails, setExpandedTrails] = useState([]);
    // The map's markers are Google Maps objects, not rendered output, so they live in a ref.
    const marksRef = useRef([]);
    console.log('RENDERING', { expandedTrails });

    function showTrailCard(t) {
        setExpandedTrails(expandedTrails.concat(t));
    }

    function hideTrailCard(trail) {
        setExpandedTrails(expandedTrails.filter(t => t.fileName != trail.fileName));
    }

    function getCenter(bounds) {
        return {
            lat: (bounds.n + bounds.s) / 2,
            lng: (bounds.e + bounds.w) / 2
        };
    }

    function renderData() {
        dmgMap.zoomToBounds(bounds);
        let marks = locations.map(l => {
            let mark = dmgMap.markLocation(l);
            mark.addListener('click', function() {
                this.dmgOnClick(l);
            });
            mark.dmgOnClick = showTrailCard; // init
            return mark;
        });
        marksRef.current = marks;
    }

    function assignMarkClickHandlers() {
        marksRef.current.forEach(m => m.dmgOnClick = showTrailCard);
    }

    function checkDataAndApiLoaded() {
        if (dataLoaded && mapApiLoaded) {
            console.info("Data & API loaded.", { dataLoaded, mapApiLoaded });
            renderData();
        } else {
            console.info("Data & API not yet loaded.", { dataLoaded, mapApiLoaded });
        }
    }

    function onMapReady(map) {
        setDmgMap(map);
        setMapApiLoaded(true);
    }

    useEffect(() => {
        setTimeout(() => {
            console.log({ center: getCenter(JSON_DATA.bounds) });
            setBounds(JSON_DATA.bounds);
            setLocations(JSON_DATA.locations);
            setDataLoaded(true);
        }, 1000);
    }, []);

    useEffect(checkDataAndApiLoaded, [mapApiLoaded, dataLoaded]);

    useEffect(assignMarkClickHandlers); // keep things up-to-date after every render

    return (
        <Fragment>
            <div className={styles.sidebar}>
                {expandedTrails.map(t => (
                    <TrailHeadCard
                        key={t.fileName}
                        trail={t}
                        hideTrailCard={() => hideTrailCard(t)}
                    />
                ))}
            </div>
            <div className={styles.trailheadmap} style={{ height: '100%', width: '100%' }}>
                <BaseMap
                    defaultCenter={DEFAULT_CENTER}
                    defaultZoom={DEFAULT_ZOOM}
                    onMapReady={onMapReady}
                />
            </div>
        </Fragment>
    );
}
