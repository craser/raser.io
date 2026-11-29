// ABOUTME: Nav button that opens the Ask the Archive modal.
// ABOUTME: Sits beside the Search button in the site header.

import BrainIcon from "@/components/ask/BrainIcon";
import { NavButton } from "@/components/navigation/NavButton";
import { useAskContext } from "@/components/ask/AskProvider";
import { useAnalytics } from "@/components/analytics/AnalyticsProvider";

export default function AskButton() {
    const askContext = useAskContext();
    const analytics = useAnalytics();

    const open = (e) => {
        e.preventDefault();
        analytics.fireUiEngagement('ask', 'open');
        askContext.showAskUi(true);
    };

    return (
        <NavButton data-testid="ask-button" Icon={BrainIcon} onClick={open}>
            Ask
        </NavButton>
    );
}
