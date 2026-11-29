import { useFlags, withLDProvider } from "launchdarkly-react-client-sdk";
import SiteConfig from "@/lib/SiteConfig";
import { FLAG_CONTEXT } from "@/lib/flags/flagContext";

export function useFeatureFlags() {
    return useFlags();
}

export function useFeatureEnabled(feature) {
    const flags = useFeatureFlags();
    let enabled = feature in flags && flags[feature];
    console.log(`feature ${feature} enabled? ${enabled}`);
    return enabled;
}

const siteConfig = new SiteConfig();
const config = {
    clientSideID: siteConfig.getValue('launchdarkly.clientSideId'),
    context: FLAG_CONTEXT
};

function FeatureFlagProvider({ children }) {
    return children;
}

export default withLDProvider(config)(FeatureFlagProvider);
