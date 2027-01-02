// ABOUTME: Tests MapPageLayout: a map page is framed by StandardLayout, the site's standard header, navigation and
// ABOUTME: <main>, with the map as its content. StandardLayout is stubbed; its own test and the e2e tests cover it.

import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import MapPageLayout from '@/components/templates/MapPageLayout';

const captured = {};

jest.mock('@/components/templates/StandardLayout', () => ({
    __esModule: true,
    default: (props) => {
        captured.standardLayout = props;
        return <div data-testid="standard-layout">{props.content}</div>;
    }
}));

describe('MapPageLayout', () => {
    it('frames the map with StandardLayout, the site\'s standard header as the page\'s h1', () => {
        render(<MapPageLayout><p data-testid="the-map">map</p></MapPageLayout>);
        expect(screen.getByTestId('standard-layout')).toContainElement(screen.getByTestId('the-map'));
        // The banner stays the h1: a map page has no heading of its own.
        expect(captured.standardLayout).not.toHaveProperty('siteTitleIsHeading');
    });
});
