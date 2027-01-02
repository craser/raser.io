// ABOUTME: Tests TrackDetails, the drawer beneath a track's map: it opens and closes, shows the ride's figures in
// ABOUTME: imperial or metric units, holds the elevation chart, and links to the GPX file and back to the post.
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import TrackDetails from '@/components/maps/TrackDetails';

const POINTS = [0, 1, 2].map(i => ({
    latitude: 34 + (i / 100),
    longitude: -118,
    meters: i * 1000,
    elevation: 100 + (i * 100),
    seconds: i * 600,
}));

const TRACK = {
    points: POINTS,
    meters: 16093.44,
    climbingMeters: 304.8,
    durationSeconds: 5400,
    bounds: { n: 34.02, s: 34, e: -118, w: -118 },
};

const POST = { entryId: 3412, title: 'Over the Hump #5' };

function renderDetails(props = {}) {
    return render(<TrackDetails track={TRACK} post={POST} downloadUrl="https://cdn.example/ride.gpx"
                                onPointChange={() => {}} {...props}/>);
}

it('is a disclosure named Details, open to begin with', () => {
    renderDetails();
    const drawer = screen.getByTestId('track-details');
    expect(drawer.tagName).toBe('DETAILS');
    expect(drawer).toHaveAttribute('open');
    expect(screen.getByTestId('track-details-toggle')).toHaveTextContent('Details');
});

it('closes and opens again from its toggle', () => {
    renderDetails();
    const drawer = screen.getByTestId('track-details');
    fireEvent.click(screen.getByTestId('track-details-toggle'));
    expect(drawer).not.toHaveAttribute('open');
    fireEvent.click(screen.getByTestId('track-details-toggle'));
    expect(drawer).toHaveAttribute('open');
});

it('shows the ride\'s time, distance and climbing in imperial units', () => {
    renderDetails();
    expect(screen.getByTestId('track-duration')).toHaveTextContent('1:30:00');
    expect(screen.getByTestId('track-distance')).toHaveTextContent('10.00 mi');
    expect(screen.getByTestId('track-climbing')).toHaveTextContent('1000 ft');
});

it('switches the figures and the chart to metric, and back', () => {
    renderDetails();
    const imperial = screen.getByTestId('units-imperial');
    const metric = screen.getByTestId('units-metric');
    expect(imperial).toHaveAttribute('aria-pressed', 'true');
    expect(metric).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(metric);

    expect(metric).toHaveAttribute('aria-pressed', 'true');
    expect(imperial).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('track-distance')).toHaveTextContent('16.09 km');
    expect(screen.getByTestId('track-climbing')).toHaveTextContent('305 m');
    expect(screen.getByTestId('elevation-distance')).toHaveTextContent('2.00 km');

    fireEvent.click(imperial);
    expect(screen.getByTestId('track-distance')).toHaveTextContent('10.00 mi');
});

it('leaves out the time and climbing when the track has none', () => {
    renderDetails({ track: { ...TRACK, durationSeconds: null, climbingMeters: null } });
    expect(screen.queryByTestId('track-duration')).toBeNull();
    expect(screen.queryByTestId('track-climbing')).toBeNull();
    expect(screen.getByTestId('track-distance')).toBeInTheDocument();
});

it('holds the elevation chart, passing on the point the reader is on', () => {
    const onPointChange = jest.fn();
    renderDetails({ onPointChange });
    fireEvent.keyDown(screen.getByTestId('elevation-chart'), { key: 'End' });
    expect(onPointChange).toHaveBeenLastCalledWith(POINTS[2]);
});

it('links to the GPX file as a download', () => {
    renderDetails();
    const link = screen.getByTestId('track-download');
    expect(link).toHaveAttribute('href', 'https://cdn.example/ride.gpx');
    expect(link).toHaveAttribute('download');
});

it('links back to the post, by its title', () => {
    renderDetails();
    const link = screen.getByTestId('track-post-link');
    expect(link).toHaveAttribute('href', '/archive/3412');
    expect(link).toHaveTextContent('Over the Hump #5');
});
