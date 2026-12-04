// ABOUTME: Hands each page's feature flags (evaluated on the server, see lib/flags/pageFlags) to its components.
// ABOUTME: No flag SDK runs in the browser; a page that passed no flags gets every flag off.
import { createContext, useContext } from "react";

const NO_FLAGS = {};
const FlagContext = createContext(NO_FLAGS);

export function useFeatureFlags() {
    return useContext(FlagContext);
}

export function useFeatureEnabled(feature) {
    return useFeatureFlags()[feature] === true;
}

export default function FeatureFlagProvider({ flags, children }) {
    return (
        <FlagContext.Provider value={flags ?? NO_FLAGS}>
            {children}
        </FlagContext.Provider>
    );
}
