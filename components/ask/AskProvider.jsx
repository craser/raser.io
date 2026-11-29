// ABOUTME: Context holding whether the Ask modal is open.
// ABOUTME: The conversation itself is kept by the modal, in sessionStorage; see Ask.jsx.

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
