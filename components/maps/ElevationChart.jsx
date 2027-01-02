// ABOUTME: A track's elevation against distance along it, drawn as an SVG area. The point under the pointer, or chosen
// ABOUTME: with the arrow keys, is read out beneath the chart and reported, so the map can mark where it is.
import { useState } from 'react';
import styles from './ElevationChart.module.scss';
import { formatDistance, formatDuration, formatElevation } from '@/lib/maps/TrackUnits';

/** The drawing's own coordinates; the SVG stretches them to whatever box it's given. */
const WIDTH = 1000;
const HEIGHT = 200;

/** A keystroke moves about a hundredth of the way along the track. */
const KEY_STEPS = 100;

function describe(point, units) {
    const parts = [formatDistance(point.meters, units), formatElevation(point.elevation, units)];
    if (point.seconds !== undefined) {
        parts.push(formatDuration(point.seconds));
    }
    return parts.join(' · ');
}

/** The index of the point nearest the given distance along the track. Points are in order of distance. */
function nearestIndex(points, meters) {
    let low = 0;
    let high = points.length - 1;
    while (high - low > 1) {
        const middle = Math.floor((low + high) / 2);
        if (points[middle].meters < meters) {
            low = middle;
        } else {
            high = middle;
        }
    }
    return (meters - points[low].meters) <= (points[high].meters - meters) ? low : high;
}

function clamp(n, min, max) {
    return Math.min(Math.max(n, min), max);
}

/**
 * @param points the track's profiled points (see TrackProfile); those without an elevation are left out
 * @param units how to show distances and elevations (see TrackUnits)
 * @param onPointChange called with the point the reader is on, or null once they leave the chart
 */
export default function ElevationChart({ points, units, onPointChange }) {
    const [activeIndex, setActiveIndex] = useState(null);
    const charted = points.filter(p => p.elevation !== undefined);
    if (charted.length < 2) {
        return null;
    }

    const lastIndex = charted.length - 1;
    const first = charted[0].meters;
    const last = charted[lastIndex].meters;
    const elevations = charted.map(p => p.elevation);
    const lowest = Math.min(...elevations);
    const highest = Math.max(...elevations);
    const x = meters => ((meters - first) / ((last - first) || 1)) * WIDTH;
    const y = elevation => HEIGHT - (((elevation - lowest) / ((highest - lowest) || 1)) * HEIGHT);

    const outline = charted.map(p => `${x(p.meters).toFixed(1)},${y(p.elevation).toFixed(1)}`).join(' L');
    const area = `M${x(first)},${HEIGHT} L${outline} L${x(last)},${HEIGHT} Z`;
    const active = activeIndex === null ? null : charted[activeIndex];

    function choose(index) {
        setActiveIndex(index);
        onPointChange(index === null ? null : charted[index]);
    }

    function onPointerMove(event) {
        const box = event.currentTarget.getBoundingClientRect();
        const fraction = clamp((event.clientX - box.left) / box.width, 0, 1);
        choose(nearestIndex(charted, first + (fraction * (last - first))));
    }

    function onKeyDown(event) {
        const step = Math.max(1, Math.round(charted.length / KEY_STEPS));
        const moves = {
            ArrowRight: i => (i === null ? 0 : i + step),
            ArrowUp: i => (i === null ? 0 : i + step),
            ArrowLeft: i => (i === null ? 0 : i - step),
            ArrowDown: i => (i === null ? 0 : i - step),
            Home: () => 0,
            End: () => lastIndex,
        };
        const move = moves[event.key];
        if (move) {
            event.preventDefault();
            choose(clamp(move(activeIndex), 0, lastIndex));
        }
    }

    return (
        <figure className={styles.elevation}>
            <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className={styles.chart}
                 data-testid="elevation-chart" role="slider" tabIndex={0} aria-label="Elevation along the route"
                 aria-valuemin={0} aria-valuemax={lastIndex} aria-valuenow={activeIndex ?? 0}
                 aria-valuetext={describe(active ?? charted[0], units)}
                 onPointerMove={onPointerMove} onPointerDown={onPointerMove} onPointerLeave={() => choose(null)}
                 onKeyDown={onKeyDown} onBlur={() => choose(null)}>
                <path d={area} className={styles.area} data-testid="elevation-area"/>
                {active &&
                    <line x1={x(active.meters)} x2={x(active.meters)} y1={0} y2={HEIGHT}
                          className={styles.cursor} data-testid="elevation-cursor"/>
                }
            </svg>
            <figcaption className={styles.caption}>
                <span data-testid="elevation-range">
                    {formatElevation(lowest, units)} – {formatElevation(highest, units)}
                </span>
                <span className={styles.readout} data-testid="elevation-readout">
                    {active ? describe(active, units) : null}
                </span>
                <span data-testid="elevation-distance">{formatDistance(last - first, units)}</span>
            </figcaption>
        </figure>
    );
}
