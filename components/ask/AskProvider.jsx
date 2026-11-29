// ABOUTME: Context holding whether the Ask modal is open.
// ABOUTME: The conversation itself lives inside the modal, so closing it starts fresh.

import { createContext, useContext, useState } from "react";

const AskContextObj = createContext({
    isUiVisible: () => false,
    showAskUi: () => {},
});

export function useAskContext() {
    return useContext(AskContextObj);
}

export default function AskProvider({ children }) {
    const [isUiVisible, setIsUiVisible] = useState(false);

    const context = {
        isUiVisible: () => isUiVisible,
        showAskUi: (visible) => setIsUiVisible(!!visible),
    };

    return (
        <AskContextObj.Provider value={context}>
            {children}
        </AskContextObj.Provider>
    );
}
