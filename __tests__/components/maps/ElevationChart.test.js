// ABOUTME: Tests ElevationChart: it draws a track's elevation against distance, reads out the point under the
// ABOUTME: pointer or chosen with the arrow keys, reports that point, and draws nothing without elevations.
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import ElevationChart from '@/components/maps/ElevationChart';
import { TRACK_UNITS } from '@/lib/maps/TrackUnits';

const { imperial, metric } = TRACK_UNITS;

/** 0 to 3000 m along the track, climbing from 100 m to 400 m, a minute per 1000 m. */
const POINTS = [0, 1, 2, 3].map(i => ({
    latitude: 34 + (i / 100),
    longitude: -118,
    meters: i * 1000,
    elevation: 100 + (i * 100),
    seconds: i * 60,
}));

const CHART_WIDTH = 300;

function renderChart(props = {}) {
    const result = render(<ElevationChart points={POINTS} units={metric} onPointChange={() => {}} {...props}/>);
    // jsdom lays nothing out, so the chart is given the box a browser would.
    screen.getByTestId('elevation-chart').getBoundingClientRect = () => ({ left: 0, width: CHART_WIDTH, top: 0, height: 100 });
    return result;
}

function pointAt(fraction) {
    fireEvent.pointerMove(screen.getByTestId('elevation-chart'), { clientX: fraction * CHART_WIDTH });
}

it('draws the elevation profile as an area', () => {
    renderChart();
    expect(screen.getByTestId('elevation-area').getAttribute('d')).toMatch(/^M/);
});

it('labels the chart with its lowest and highest elevation and its distance', () => {
    renderChart();
    expect(screen.getByTestId('elevation-range')).toHaveTextContent('100 m – 400 m');
    expect(screen.getByTestId('elevation-distance')).toHaveTextContent('3.00 km');
});

it('shows its labels in the units it is given', () => {
    renderChart({ units: imperial });
    expect(screen.getByTestId('elevation-range')).toHaveTextContent('328 ft – 1312 ft');
    expect(screen.getByTestId('elevation-distance')).toHaveTextContent('1.86 mi');
});

it('reads out and reports the point nearest the pointer', () => {
    const onPointChange = jest.fn();
    renderChart({ onPointChange });

    pointAt(0.7); // 2100 m along: nearest the point at 2000 m

    expect(onPointChange).toHaveBeenLastCalledWith(POINTS[2]);
    expect(screen.getByTestId('elevation-readout')).toHaveTextContent('2.00 km · 300 m · 0:02:00');
    expect(screen.getByTestId('elevation-cursor')).toBeInTheDocument();
});

it('keeps the pointer within the track at the chart\'s edges', () => {
    const onPointChange = jest.fn();
    renderChart({ onPointChange });

    pointAt(-0.5);
    expect(onPointChange).toHaveBeenLastCalledWith(POINTS[0]);
    pointAt(1.5);
    expect(onPointChange).toHaveBeenLastCalledWith(POINTS[3]);
});

it('clears the point when the pointer leaves', () => {
    const onPointChange = jest.fn();
    renderChart({ onPointChange });

    pointAt(0.5);
    fireEvent.pointerLeave(screen.getByTestId('elevation-chart'));

    expect(onPointChange).toHaveBeenLastCalledWith(null);
    expect(screen.queryByTestId('elevation-cursor')).toBeNull();
    expect(screen.getByTestId('elevation-readout')).toBeEmptyDOMElement();
});

it('leaves the time out of the readout when the track has no times', () => {
    const untimed = POINTS.map(({ seconds, ...p }) => p);
    renderChart({ points: untimed });

    pointAt(0);

    expect(screen.getByTestId('elevation-readout')).toHaveTextContent(/^0\.00 km · 100 m$/);
});

describe('from the keyboard', () => {
    it('is a slider along the route, starting at its beginning', () => {
        renderChart();
        const chart = screen.getByTestId('elevation-chart');
        expect(chart).toHaveAttribute('role', 'slider');
        expect(chart).toHaveAttribute('tabindex', '0');
        expect(chart).toHaveAccessibleName('Elevation along the route');
    });

    it('steps along the track with the arrow keys, and says where it is', () => {
        const onPointChange = jest.fn();
        renderChart({ onPointChange });
        const chart = screen.getByTestId('elevation-chart');

        fireEvent.keyDown(chart, { key: 'ArrowRight' });
        expect(onPointChange).toHaveBeenLastCalledWith(POINTS[0]);
        fireEvent.keyDown(chart, { key: 'ArrowRight' });
        expect(onPointChange).toHaveBeenLastCalledWith(POINTS[1]);
        fireEvent.keyDown(chart, { key: 'ArrowLeft' });
        expect(onPointChange).toHaveBeenLastCalledWith(POINTS[0]);
        expect(chart).toHaveAttribute('aria-valuetext', '0.00 km · 100 m · 0:00:00');
    });

    it('jumps to the ends with Home and End', () => {
        const onPointChange = jest.fn();
        renderChart({ onPointChange });
        const chart = screen.getByTestId('elevation-chart');

        fireEvent.keyDown(chart, { key: 'End' });
        expect(onPointChange).toHaveBeenLastCalledWith(POINTS[3]);
        fireEvent.keyDown(chart, { key: 'Home' });
        expect(onPointChange).toHaveBeenLastCalledWith(POINTS[0]);
    });

    it('clears the point when it loses focus', () => {
        const onPointChange = jest.fn();
        renderChart({ onPointChange });
        const chart = screen.getByTestId('elevation-chart');

        fireEvent.keyDown(chart, { key: 'End' });
        fireEvent.blur(chart);

        expect(onPointChange).toHaveBeenLastCalledWith(null);
    });
});

it('draws nothing when fewer than two points have an elevation', () => {
    const flat = POINTS.map(({ elevation, ...p }, i) => (i === 0 ? { ...p, elevation } : p));
    const { container } = render(<ElevationChart points={flat} units={metric} onPointChange={() => {}}/>);
    expect(container).toBeEmptyDOMElement();
});
