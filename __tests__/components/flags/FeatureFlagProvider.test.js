// ABOUTME: Tests the flag provider: flags arrive as page props (evaluated on the server) and gate children.
// ABOUTME: No LaunchDarkly in the browser: a missing or unknown flag reads as off.
import FeatureFlagProvider, { useFeatureEnabled } from "@/components/flags/FeatureFlagProvider";
import { render } from "@testing-library/react";
import FeatureEnabled from "@/components/flags/FeatureEnabled";
import FeatureDisabled from "@/components/flags/FeatureDisabled";

function Probe({ feature }) {
    return <div data-testid="probe">{useFeatureEnabled(feature) ? 'on' : 'off'}</div>;
}

function probe(flags, feature) {
    return render(
        <FeatureFlagProvider flags={flags}>
            <Probe feature={feature}/>
        </FeatureFlagProvider>
    ).getByTestId('probe').textContent;
}

describe('FeatureFlagProvider', () => {
    it('renders its children', () => {
        const { getByTestId } = render(
            <FeatureFlagProvider flags={{}}>
                <div data-testid="child">child</div>
            </FeatureFlagProvider>
        );
        expect(getByTestId('child')).toBeTruthy();
    });

    it('reports a flag that is on', () => {
        expect(probe({ dummyFeature: true }, 'dummyFeature')).toBe('on');
    });

    it('reports a flag that is off', () => {
        expect(probe({ dummyFeature: false }, 'dummyFeature')).toBe('off');
    });

    it('reports an unknown flag as off', () => {
        expect(probe({}, 'nope')).toBe('off');
    });

    it('reports every flag as off when the page passed no flags', () => {
        expect(probe(undefined, 'dummyFeature')).toBe('off');
    });

    it('reports flags as off with no provider at all', () => {
        const { getByTestId } = render(<Probe feature="dummyFeature"/>);
        expect(getByTestId('probe').textContent).toBe('off');
    });
});

describe('FeatureEnabled', () => {
    const renderEnabled = (flags) => render(
        <FeatureFlagProvider flags={flags}>
            <FeatureEnabled feature="dummyFeature">
                <div data-testid="enabled">enabled</div>
            </FeatureEnabled>
        </FeatureFlagProvider>
    );

    it('shows children when the feature is on', () => {
        expect(renderEnabled({ dummyFeature: true }).queryByTestId('enabled')).toBeTruthy();
    });

    it('hides children when the feature is off', () => {
        expect(renderEnabled({ dummyFeature: false }).queryByTestId('enabled')).toBeNull();
    });
});

describe('FeatureDisabled', () => {
    const renderDisabled = (flags) => render(
        <FeatureFlagProvider flags={flags}>
            <FeatureDisabled feature="dummyFeature">
                <div data-testid="disabled">disabled</div>
            </FeatureDisabled>
        </FeatureFlagProvider>
    );

    it('shows children when the feature is off', () => {
        expect(renderDisabled({ dummyFeature: false }).queryByTestId('disabled')).toBeTruthy();
    });

    it('hides children when the feature is on', () => {
        expect(renderDisabled({ dummyFeature: true }).queryByTestId('disabled')).toBeNull();
    });
});
