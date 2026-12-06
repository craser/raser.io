import AnalyticsProvider, { useAnalytics } from "@/components/analytics/AnalyticsProvider";
import { render, waitFor } from "@testing-library/react";
import * as amplitude from '@amplitude/analytics-browser';


async function renderScaffold(Component) {
    return render(
        <AnalyticsProvider>
            <Component/>
        </AnalyticsProvider>
    );
}

jest.mock('@amplitude/analytics-browser', () => ({
    init: jest.fn(),
    track: jest.fn(),
}));

describe('AnalyticsContext', () => {

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('check amplitude mocking', () => {
        expect.assertions(2);
        amplitude.init('derp', {});
        amplitude.track('flim');
        expect(amplitude.init).toHaveBeenCalledWith('derp', {});
        expect(amplitude.track).toHaveBeenCalledWith('flim');
    });

    test('should initialize with autocapture enabled', async () => {
        await renderScaffold(() => <></>);
        await waitFor(() => {
            expect(amplitude.init).toHaveBeenCalledWith(expect.stringMatching(/.+/), { autocapture: true });
        });
    });

    test('calling fire should pass through to Amplitude', async () => {
        await renderScaffold(() => {
            const analytics = useAnalytics();
            analytics.fire('dummy event');
        });
        await waitFor(() => {
            expect(amplitude.track).toHaveBeenCalledWith('dummy event');
        });
    });

    test('should pass page view even throughk', async () => {
        await renderScaffold(() => {
            const analyticsContext = useAnalytics();
            analyticsContext.firePageView('DUMMY_VALUE', { data: 'DUMMY_DATA' });
            return <>I want to be an Air Force Ranger!</>
        });
        await waitFor(() => {
            expect(amplitude.track).toHaveBeenCalledWith('pageview');
        });
    });

    describe('fireReferrer', () => {
        let errorSpy;

        beforeEach(() => {
            errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
        });

        afterEach(() => {
            errorSpy.mockRestore();
        });

        function renderReferrerCalls(referrers) {
            let analytics;
            const Grab = () => { analytics = useAnalytics(); return null; };
            render(<AnalyticsProvider><Grab/></AnalyticsProvider>);
            referrers.forEach(r => analytics.fireReferrer(r, { post: '1' }));
        }

        test('an empty referrer (direct visit) is not reported and logs no error', () => {
            renderReferrerCalls(['']);
            expect(amplitude.track).not.toHaveBeenCalled();
            expect(errorSpy).not.toHaveBeenCalled();
        });

        test('an outside referrer is reported', () => {
            renderReferrerCalls(['https://www.google.com/search?q=raser']);
            expect(amplitude.track).toHaveBeenCalledWith('referred');
        });

        test('the referrer is reported only once per page load, however many posts are viewed', () => {
            renderReferrerCalls([
                'https://www.google.com/search?q=raser',
                'https://www.google.com/search?q=raser',
                'https://www.google.com/search?q=raser',
            ]);
            expect(amplitude.track).toHaveBeenCalledTimes(1);
        });

        test('a malformed referrer is still logged as an error', () => {
            renderReferrerCalls(['not a url']);
            expect(amplitude.track).not.toHaveBeenCalled();
            expect(errorSpy).toHaveBeenCalled();
        });
    });

});
