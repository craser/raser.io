import * as amplitude from '@amplitude/analytics-browser';
import { createContext, useContext, useEffect, useState } from "react";
import SiteConfig from "@/lib/SiteConfig";

const log = (...args) => {
    console.log(...args);
}

const AnalyticsContextObj = createContext({
    firePageView: log,
    fireImgFail: log,
    fireUiEngagement: log,
    fireReferrer: log,
    fire: log,
})

export function useAnalytics() {
    return useContext(AnalyticsContextObj);
}

export default function AnalyticsProvider({ children }) {
    let siteConfig = new SiteConfig();
    const apiKey = siteConfig.getValue('amplitude.apiKey');
    const options = siteConfig.getValue('amplitude.browser.options');
    // Built once: this provider lives in _app, so the context outlasts client-side navigation
    // between posts, and remembers per page load whether the referrer has been handled.
    const [analyticsContext] = useState(buildAnalyticsContext);
    useEffect(() => {
        window.addEventListener('load', () => {
            amplitude.init(apiKey, options);
        });
    }, [apiKey, options]);

    return (
        <AnalyticsContextObj.Provider value={analyticsContext}>
            {children}
        </AnalyticsContextObj.Provider>
    );
}

function buildAnalyticsContext() {
    // document.referrer is fixed for the whole page load, so only the first call means anything.
    let referrerHandled = false;

    const fire = (eventName) => {
        try {
            console.info(`analytics event: "${eventName}"`);
            amplitude.track(eventName);
        } catch (e) {
            console.error(`error while logging analytics event`, e);
            console.error(e);
        }
    };
    return {
        fire, // Free-form events. Use sparingly, I think? Should I even open this door?
        firePageView: (value, metadata) => fire('pageview', value, metadata),
        fireImgFail: (imageName, metadata) => fire('imgfail', imageName, metadata),
        fireUiEngagement: (element, action, metadata) => fire('engagement', `${element}`, { ...metadata, action }),
        fireReferrer: (referrer, metadata) => {
            if (referrerHandled) {
                return; // Already handled for this page load; later posts weren't referred.
            }
            referrerHandled = true;
            if (!referrer) {
                return; // Direct visit: nothing to report.
            }
            try {
                let referrerHost = new URL(referrer).host;
                if (referrerHost !== window.location.host) {
                    fire('referred', referrerHost, { ...metadata, referrer, host: referrerHost });
                }
            } catch (e) {
                console.error(e);
            }
        }
    }
}
