// ABOUTME: Tests BaseMap, the shim around google-map-react: it hands back a DmgMap once the Maps API loads, and
// ABOUTME: leaves out Google's fullscreen button, which the site header's buttons sit over. google-map-react is stubbed.
import { act, render } from '@testing-library/react';
import '@testing-library/jest-dom';
import BaseMap from '@/components/maps/BaseMap';

const google = {};

jest.mock('google-map-react', () => ({
    __esModule: true,
    default: (props) => {
        google.props = props;
        return <div data-testid="google-map"/>;
    },
}));

beforeEach(() => {
    delete google.props;
});

it('leaves out Google\'s fullscreen button', () => {
    render(<BaseMap onMapReady={() => {}}/>);
    expect(google.props.options).toMatchObject({ fullscreenControl: false });
});

it('uses the Maps API internals, with the configured browser key', () => {
    render(<BaseMap onMapReady={() => {}}/>);
    expect(google.props.yesIWantToUseGoogleMapApiInternals).toBe(true);
    expect(google.props.bootstrapURLKeys).toHaveProperty('key');
});

it('starts at the center and zoom it is given', () => {
    render(<BaseMap onMapReady={() => {}} defaultCenter={{ lat: 36, lng: -118 }} defaultZoom={7}/>);
    expect(google.props.defaultCenter).toEqual({ lat: 36, lng: -118 });
    expect(google.props.defaultZoom).toBe(7);
});

it('hands back a DmgMap wrapping the loaded map', () => {
    const onMapReady = jest.fn();
    render(<BaseMap onMapReady={onMapReady}/>);
    const map = { fitBounds: jest.fn() };
    const maps = {
        LatLng: function (lat, lng) { this.lat = lat; this.lng = lng; },
        LatLngBounds: function (sw, ne) { this.sw = sw; this.ne = ne; },
    };

    act(() => google.props.onGoogleApiLoaded({ map, maps }));

    const dmgMap = onMapReady.mock.calls[0][0];
    dmgMap.zoomToBounds({ n: 1, s: 0, e: 1, w: 0 });
    expect(map.fitBounds).toHaveBeenCalled();
});
