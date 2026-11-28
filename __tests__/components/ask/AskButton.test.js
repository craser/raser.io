// ABOUTME: Tests AskButton, the nav button that opens the Ask modal.
// ABOUTME: It is a labeled NavButton with the MessageCircle icon; clicking opens the UI and records the engagement.

import { render } from '@testing-library/react';
import '@testing-library/jest-dom';
import AskButton from '@/components/ask/AskButton';
import { useAskContext } from '@/components/ask/AskProvider';
import { useAnalytics } from '@/components/analytics/AnalyticsProvider';

jest.mock('@/components/ask/AskProvider', () => ({ useAskContext: jest.fn() }));
jest.mock('@/components/analytics/AnalyticsProvider', () => ({ useAnalytics: jest.fn() }));
jest.mock('@/components/navigation/NavButton.module.scss', () => ({}));
jest.mock('lucide-react', () => ({ MessageCircle: () => <b data-testid="message-circle-icon"/> }));

describe('AskButton', () => {
    let askContext, analytics;

    beforeEach(() => {
        askContext = { showAskUi: jest.fn() };
        analytics = { fireUiEngagement: jest.fn() };
        useAskContext.mockReturnValue(askContext);
        useAnalytics.mockReturnValue(analytics);
    });

    it('renders a button labeled Ask with the message icon', () => {
        const { getByTestId } = render(<AskButton/>);
        const button = getByTestId('ask-button');
        expect(button).toHaveTextContent('Ask');
        expect(button).toContainElement(getByTestId('message-circle-icon'));
    });

    it('opens the Ask UI and records the engagement when clicked', () => {
        const { getByTestId } = render(<AskButton/>);
        getByTestId('ask-button').click();
        expect(askContext.showAskUi).toHaveBeenCalledWith(true);
        expect(analytics.fireUiEngagement).toHaveBeenCalledWith('ask', 'open');
    });
});
