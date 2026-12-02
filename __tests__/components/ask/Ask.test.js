// ABOUTME: Tests the Ask modal: disclosure, streaming answers, source links, refusals, history, the 6-question cap,
// ABOUTME: and a conversation that persists in sessionStorage across closing, reopening and page loads.

import { useState } from 'react';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import '@testing-library/jest-dom';
import Ask from '@/components/ask/Ask';
import ModalProvider from '@/components/modal/ModalProvider';
import { useAskContext } from '@/components/ask/AskProvider';
import { useAnalytics } from '@/components/analytics/AnalyticsProvider';
import { ask } from '@/lib/ask/askClient';

jest.mock('@/lib/ask/askClient', () => ({ ask: jest.fn() }));
jest.mock('@/components/ask/AskProvider', () => ({ useAskContext: jest.fn() }));
jest.mock('@/components/analytics/AnalyticsProvider', () => ({ useAnalytics: jest.fn() }));
jest.mock('next/link', () => ({ __esModule: true, default: ({ href, children, onClick }) => <a href={href} onClick={(e) => { e.preventDefault(); onClick?.(e); }}>{children}</a> }));

const DISCLOSURE = 'My brain in a jar.';

async function* events(...list) {
    for (const event of list) yield event;
}

const answered = (text, links = []) => events(
    { type: 'delta', text },
    { type: 'done', mode: 'answered', links }
);

// The Modal portals into the ModalProvider's root, which only exists after the first render.
function Harness({ visible, showAskUi }) {
    const [ready, setReady] = useState(false);
    useAskContext.mockReturnValue({ isUiVisible: () => visible && ready, showAskUi });
    return <ModalProvider><Effect onReady={() => setReady(true)}/><Ask/></ModalProvider>;
}
import { useEffect } from 'react';
function Effect({ onReady }) {
    useEffect(onReady, []);
    return null;
}

function renderAsk({ visible = true } = {}) {
    const showAskUi = jest.fn();
    const utils = render(<Harness visible={visible} showAskUi={showAskUi}/>);
    return { ...utils, showAskUi };
}

async function submit(text) {
    await userEvent.type(screen.getByTestId('ask-input'), `${text}{Enter}`);
}

describe('Ask', () => {
    let analytics;

    beforeEach(() => {
        analytics = { fireUiEngagement: jest.fn() };
        useAnalytics.mockReturnValue(analytics);
        ask.mockReset();
        window.sessionStorage.clear();
    });

    it('renders nothing when not visible', () => {
        renderAsk({ visible: false });
        expect(screen.queryByTestId('ask-ui')).toBeNull();
    });

    it('shows the disclosure strip with the exact copy', async () => {
        renderAsk();
        expect(await screen.findByText(DISCLOSURE)).toBeInTheDocument();
    });

    it('has a polite live region for the conversation', async () => {
        renderAsk();
        expect(await screen.findByTestId('ask-conversation')).toHaveAttribute('aria-live', 'polite');
    });

    describe('announcing to screen readers (#123)', () => {
        /** An answer that streams 'partial', then waits for release() before it finishes. */
        function streamUntilReleased() {
            let release;
            const gate = new Promise(resolve => { release = resolve; });
            ask.mockImplementation(async function* () {
                yield { type: 'delta', text: 'partial' };
                await gate;
                yield { type: 'delta', text: ' and the rest' };
                yield { type: 'done', mode: 'answered', links: [] };
            });
            return () => act(async () => release());
        }

        it('marks the conversation busy while an answer streams, so it is announced once, when complete', async () => {
            const release = streamUntilReleased();
            renderAsk();
            const conversation = await screen.findByTestId('ask-conversation');
            expect(conversation).toHaveAttribute('aria-busy', 'false');

            await submit('hi');
            await screen.findByText('partial');
            expect(conversation).toHaveAttribute('aria-busy', 'true');

            await release();
            await screen.findByText('partial and the rest');
            expect(conversation).toHaveAttribute('aria-busy', 'false');
        });

        it('says "Answering…" in a status line while an answer streams, and nothing once it is done', async () => {
            const release = streamUntilReleased();
            renderAsk();
            await screen.findByTestId('ask-input');
            const status = screen.getByRole('status');
            expect(status).toHaveTextContent('');

            await submit('hi');
            await screen.findByText('partial');
            expect(status).toHaveTextContent('Answering…');

            await release();
            await screen.findByText('partial and the rest');
            expect(status).toHaveTextContent('');
        });

        it('keeps the status line and Start over out of the conversation, so they are not read with each answer', async () => {
            ask.mockReturnValue(answered('first answer'));
            renderAsk();
            await screen.findByTestId('ask-input');
            await submit('hi');
            await screen.findByText('first answer');
            const conversation = screen.getByTestId('ask-conversation');
            expect(conversation).not.toContainElement(screen.getByRole('status'));
            expect(conversation).not.toContainElement(screen.getByRole('button', { name: 'Start over' }));
        });
    });

    it('streams the answer into a bubble and records the question', async () => {
        let release;
        const gate = new Promise(resolve => { release = resolve; });
        ask.mockImplementation(async function* () {
            yield { type: 'delta', text: 'I wrote ' };
            await gate;
            yield { type: 'delta', text: 'about bikes.' };
            yield { type: 'done', mode: 'answered', links: [] };
        });
        renderAsk();
        await screen.findByTestId('ask-input');

        await submit('What about bikes?');

        expect(analytics.fireUiEngagement).toHaveBeenCalledWith('ask', 'question');
        expect(await screen.findByText('I wrote')).toBeInTheDocument();
        expect(screen.getByTestId('ask-question')).toHaveTextContent('What about bikes?');
        await act(async () => release());
        await waitFor(() => expect(screen.getByTestId('ask-answer')).toHaveTextContent('I wrote about bikes.'));
    });

    it('renders source links with title and date, and records a click', async () => {
        ask.mockReturnValue(answered('See these.', [
            { entryId: 42, title: 'Bike Day', datePosted: '2021-05-04 10:11:12.123456' },
        ]));
        const { showAskUi } = renderAsk();
        await screen.findByTestId('ask-input');
        await submit('bikes?');

        const link = await screen.findByRole('link', { name: /Bike Day/ });
        expect(link).toHaveAttribute('href', '/archive/42');
        expect(link).toHaveTextContent('2021-05-04');

        await userEvent.click(link);
        expect(analytics.fireUiEngagement).toHaveBeenCalledWith('ask', 'select result', { entryId: 42 });
        expect(showAskUi).toHaveBeenCalledWith(false);
    });

    it('shows the done message', async () => {
        ask.mockReturnValue(events({ type: 'done', mode: 'not-found', links: [], message: 'Nothing on that.' }));
        renderAsk();
        await screen.findByTestId('ask-input');
        await submit('unicorns?');
        expect(await screen.findByText('Nothing on that.')).toBeInTheDocument();
    });

    it.each([
        ['429 minute', { type: 'refused', status: 429, error: 'minute' }, "That's a lot of questions in a short time. Give it a minute."],
        ['429 day', { type: 'refused', status: 429, error: 'day' }, "That's the limit for today. Come back tomorrow, or try Search."],
        ['503 disabled', { type: 'refused', status: 503, error: 'disabled' }, 'Ask is switched off right now.'],
        ['503 misconfigured', { type: 'refused', status: 503, error: 'misconfigured' }, 'Ask is switched off right now.'],
        ['403', { type: 'refused', status: 403, error: 'forbidden' }, 'Something went wrong. Try again in a bit.'],
        ['500', { type: 'refused', status: 500, error: 'unavailable' }, 'Something went wrong. Try again in a bit.'],
        ['error event', { type: 'error' }, 'Something went wrong. Try again in a bit.'],
    ])('shows the right copy for %s', async (_name, event, copy) => {
        ask.mockReturnValue(events(event));
        renderAsk();
        await screen.findByTestId('ask-input');
        await submit('hi');
        expect(await screen.findByTestId('ask-notice')).toHaveTextContent(copy);
    });

    it('introduces the box without speaking as Chris', async () => {
        renderAsk();
        expect(await screen.findByText('Ask about anything Chris has written about.')).toBeInTheDocument();
    });

    it('shows the generic copy when the stream ends without a done or error event', async () => {
        ask.mockReturnValue(events({ type: 'delta', text: 'Half an ans' }));
        renderAsk();
        await screen.findByTestId('ask-input');
        await submit('hi');
        expect(await screen.findByTestId('ask-notice')).toHaveTextContent('Something went wrong. Try again in a bit.');
    });

    it('shows the generic copy when the request itself fails', async () => {
        jest.spyOn(console, 'error').mockImplementation(() => {});
        ask.mockImplementation(async function* () { throw new TypeError('Failed to fetch'); });
        renderAsk();
        await screen.findByTestId('ask-input');
        await submit('hi');
        expect(await screen.findByTestId('ask-notice')).toHaveTextContent('Something went wrong. Try again in a bit.');
        console.error.mockRestore();
    });

    it('sends the last two exchanges as history on follow-ups', async () => {
        ask.mockImplementation(({ question }) => answered(`answer to ${question}`));
        renderAsk();
        await screen.findByTestId('ask-input');
        for (const q of ['q1', 'q2', 'q3', 'q4']) {
            await submit(q);
            await screen.findByText(`answer to ${q}`);
        }
        expect(ask.mock.calls[0][0].history).toEqual([]);
        expect(ask.mock.calls[1][0].history).toEqual([{ question: 'q1', answer: 'answer to q1' }]);
        expect(ask.mock.calls[3][0].history).toEqual([
            { question: 'q2', answer: 'answer to q2' },
            { question: 'q3', answer: 'answer to q3' },
        ]);
    });

    it('replaces the input after six questions', async () => {
        ask.mockImplementation(({ question }) => answered(`answer to ${question}`));
        renderAsk();
        await screen.findByTestId('ask-input');
        for (let i = 1; i <= 6; i++) {
            await submit(`q${i}`);
            await screen.findByText(`answer to q${i}`);
        }
        expect(await screen.findByText("That's as far as this conversation goes. Start over to ask more.")).toBeInTheDocument();
        expect(screen.queryByTestId('ask-input')).toBeNull();
    });

    it('ignores blank questions', async () => {
        renderAsk();
        await screen.findByTestId('ask-input');
        await submit('   ');
        expect(ask).not.toHaveBeenCalled();
    });

    it.each([
        ['clicked', () => userEvent.click(screen.getByTestId('ask-submit'))],
        ['pressed from the keyboard', async () => {
            screen.getByTestId('ask-submit').focus();
            await userEvent.keyboard('{Enter}');
        }],
    ])('puts focus back in the question box when Ask is %s with nothing typed', async (_how, trigger) => {
        renderAsk();
        const input = await screen.findByTestId('ask-input');
        await userEvent.type(input, '   ');
        await trigger();
        expect(ask).not.toHaveBeenCalled();
        expect(input).toHaveFocus();
    });

    it('aborts an in-flight request when closed', async () => {
        let signal;
        ask.mockImplementation(async function* (request) {
            signal = request.signal;
            yield { type: 'delta', text: 'partial' };
            await new Promise(() => {});
        });
        const { unmount } = renderAsk();
        await screen.findByTestId('ask-input');
        await submit('hi');
        await screen.findByText('partial');
        expect(signal.aborted).toBe(false);
        unmount();
        expect(signal.aborted).toBe(true);
    });

    it('opens as a dialog named "Ask"', async () => {
        renderAsk();
        await screen.findByTestId('ask-input');
        expect(screen.getByRole('dialog', { name: 'Ask' })).toBeInTheDocument();
    });

    it('asks to close on Escape and on a backdrop click', async () => {
        const { showAskUi } = renderAsk();
        await screen.findByTestId('ask-input');
        await userEvent.keyboard('{Escape}');
        expect(showAskUi).toHaveBeenCalledWith(false);
        showAskUi.mockClear();
        // A click on the ::backdrop is dispatched to the <dialog> itself.
        await userEvent.click(screen.getByRole('dialog'));
        expect(showAskUi).toHaveBeenCalledWith(false);
    });

    it('keeps the conversation when closed and reopened', async () => {
        ask.mockReturnValue(answered('first answer'));
        const showAskUi = jest.fn();
        const { rerender } = render(<Harness visible showAskUi={showAskUi}/>);
        await screen.findByTestId('ask-input');
        await submit('hi');
        await screen.findByText('first answer');
        rerender(<Harness visible={false} showAskUi={showAskUi}/>);
        expect(screen.queryByTestId('ask-ui')).toBeNull();
        rerender(<Harness visible showAskUi={showAskUi}/>);
        expect(await screen.findByText('first answer')).toBeInTheDocument();
        expect(screen.getByTestId('ask-question')).toHaveTextContent('hi');
    });

    it('restores the conversation after a page load in the same browser session', async () => {
        ask.mockReturnValue(answered('first answer', [{ entryId: 42, title: 'Bike Day', datePosted: '2021-05-04 10:11:12.123456' }]));
        const first = renderAsk();
        await screen.findByTestId('ask-input');
        await submit('hi');
        await screen.findByText('first answer');
        first.unmount();

        renderAsk();
        expect(await screen.findByText('first answer')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Bike Day/ })).toHaveAttribute('href', '/archive/42');
    });

    it('sends restored exchanges as history', async () => {
        ask.mockImplementation(({ question }) => answered(`answer to ${question}`));
        const first = renderAsk();
        await screen.findByTestId('ask-input');
        await submit('q1');
        await screen.findByText('answer to q1');
        first.unmount();

        renderAsk();
        await screen.findByText('answer to q1');
        await submit('q2');
        await screen.findByText('answer to q2');
        expect(ask.mock.calls[1][0].history).toEqual([{ question: 'q1', answer: 'answer to q1' }]);
    });

    it('marks an answer cut off by closing, and leaves it out of the history', async () => {
        ask.mockImplementationOnce(async function* () {
            yield { type: 'delta', text: 'partial' };
            await new Promise(() => {});
        });
        const first = renderAsk();
        await screen.findByTestId('ask-input');
        await submit('hi');
        await screen.findByText('partial');
        first.unmount();

        renderAsk();
        expect(await screen.findByText('partial')).toBeInTheDocument();
        expect(screen.getByTestId('ask-notice')).toHaveTextContent('This answer was cut off when Ask closed.');
        expect(screen.getByRole('status')).toHaveTextContent('');
        expect(screen.getByTestId('ask-submit')).toBeEnabled();

        ask.mockReturnValue(answered('fresh'));
        await submit('again');
        await screen.findByText('fresh');
        expect(ask.mock.calls[1][0].history).toEqual([]);
    });

    it('starts over: clears the conversation, here and in storage', async () => {
        ask.mockReturnValue(answered('first answer'));
        const first = renderAsk();
        await screen.findByTestId('ask-input');
        await submit('hi');
        await screen.findByText('first answer');

        await userEvent.click(screen.getByRole('button', { name: 'Start over' }));
        expect(screen.queryByText('first answer')).toBeNull();
        expect(screen.getByText('Ask about anything Chris has written about.')).toBeInTheDocument();
        expect(screen.getByTestId('ask-input')).toHaveFocus();
        first.unmount();

        renderAsk();
        await screen.findByTestId('ask-input');
        expect(screen.queryByText('first answer')).toBeNull();
    });

    it('offers Start over only when there is something to clear and nothing streaming', async () => {
        let release;
        const gate = new Promise(resolve => { release = resolve; });
        ask.mockImplementation(async function* () {
            yield { type: 'delta', text: 'thinking' };
            await gate;
            yield { type: 'done', mode: 'answered', links: [] };
        });
        renderAsk();
        await screen.findByTestId('ask-input');
        expect(screen.queryByRole('button', { name: 'Start over' })).toBeNull();
        await submit('hi');
        await screen.findByText('thinking');
        expect(screen.queryByRole('button', { name: 'Start over' })).toBeNull();
        await act(async () => release());
        expect(await screen.findByRole('button', { name: 'Start over' })).toBeInTheDocument();
    });

    describe('a finished conversation', () => {
        async function finish() {
            ask.mockImplementation(({ question }) => answered(`answer to ${question}`));
            renderAsk();
            await screen.findByTestId('ask-input');
            for (let i = 1; i <= 6; i++) {
                await submit(`q${i}`);
                await screen.findByText(`answer to q${i}`);
            }
            await screen.findByTestId('ask-finished');
        }

        it('swaps the Ask button for a Start Over button', async () => {
            await finish();
            const finished = screen.getByTestId('ask-finished');
            expect(finished).toContainElement(screen.getByRole('button', { name: 'Start Over' }));
            expect(screen.queryByTestId('ask-submit')).toBeNull();
        });

        it('drops the Start over link', async () => {
            await finish();
            expect(screen.queryByRole('button', { name: 'Start over' })).toBeNull();
        });

        it('moves focus to Start Over', async () => {
            await finish();
            expect(screen.getByRole('button', { name: 'Start Over' })).toHaveFocus();
        });

        it('waits for the last answer to finish before offering Start Over', async () => {
            let release;
            const gate = new Promise(resolve => { release = resolve; });
            ask.mockImplementation(async function* ({ question }) {
                if (question === 'q6') await gate;
                yield { type: 'delta', text: `answer to ${question}` };
                yield { type: 'done', mode: 'answered', links: [] };
            });
            renderAsk();
            await screen.findByTestId('ask-input');
            for (let i = 1; i <= 5; i++) {
                await submit(`q${i}`);
                await screen.findByText(`answer to q${i}`);
            }
            await submit('q6');
            expect(screen.queryByRole('button', { name: 'Start Over' })).toBeNull();
            expect(screen.getByTestId('ask-submit')).toBeDisabled();

            await act(async () => release());
            expect(await screen.findByRole('button', { name: 'Start Over' })).toHaveFocus();
        });

        it('focuses Start Over when Ask reopens on a finished conversation', async () => {
            ask.mockImplementation(({ question }) => answered(`answer to ${question}`));
            const showAskUi = jest.fn();
            const { rerender } = render(<Harness visible showAskUi={showAskUi}/>);
            await screen.findByTestId('ask-input');
            for (let i = 1; i <= 6; i++) {
                await submit(`q${i}`);
                await screen.findByText(`answer to q${i}`);
            }
            rerender(<Harness visible={false} showAskUi={showAskUi}/>);
            rerender(<Harness visible showAskUi={showAskUi}/>);
            expect(await screen.findByRole('button', { name: 'Start Over' })).toHaveFocus();
        });

        it('starts over from the button', async () => {
            await finish();
            await userEvent.click(screen.getByRole('button', { name: 'Start Over' }));
            expect(analytics.fireUiEngagement).toHaveBeenCalledWith('ask', 'start over');
            expect(await screen.findByTestId('ask-input')).toHaveFocus();
            expect(screen.queryByTestId('ask-finished')).toBeNull();
            expect(screen.getByTestId('ask-submit')).toBeInTheDocument();
        });
    });

    it.each([
        ['not JSON', '{nope'],
        ['not a list', '{"question":"hi"}'],
        ['malformed turns', '[{"question":42},null,"x"]'],
    ])('starts fresh when the stored conversation is %s', async (_name, stored) => {
        window.sessionStorage.setItem('raser.io.ask.conversation', stored);
        renderAsk();
        expect(await screen.findByText('Ask about anything Chris has written about.')).toBeInTheDocument();
        expect(screen.queryByTestId('ask-turn')).toBeNull();
    });

    it('still works when sessionStorage is unavailable', async () => {
        const getItem = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
        const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
        try {
            ask.mockReturnValue(answered('still answers'));
            renderAsk();
            await screen.findByTestId('ask-input');
            await submit('hi');
            expect(await screen.findByText('still answers')).toBeInTheDocument();
        } finally {
            getItem.mockRestore();
            setItem.mockRestore();
        }
    });
    describe('the question box', () => {
        let scrollHeight;

        beforeEach(() => {
            scrollHeight = jest.spyOn(HTMLTextAreaElement.prototype, 'scrollHeight', 'get').mockReturnValue(24);
        });

        afterEach(() => scrollHeight.mockRestore());

        it('starts as a one-line text area', async () => {
            renderAsk();
            const input = await screen.findByTestId('ask-input');
            expect(input.tagName).toBe('TEXTAREA');
            expect(input).toHaveAttribute('rows', '1');
        });

        it('grows to fit what has been typed', async () => {
            renderAsk();
            const input = await screen.findByTestId('ask-input');
            scrollHeight.mockReturnValue(48);
            await userEvent.type(input, 'a question long enough to wrap');
            expect(input.style.height).toBe('48px');
        });

        it('submits on Enter', async () => {
            ask.mockReturnValue(answered('ok'));
            renderAsk();
            await screen.findByTestId('ask-input');
            await submit('hi');
            expect(ask).toHaveBeenCalledWith(expect.objectContaining({ question: 'hi' }));
        });

        it('adds a line break on Shift+Enter instead of submitting', async () => {
            renderAsk();
            const input = await screen.findByTestId('ask-input');
            await userEvent.type(input, 'one{Shift>}{Enter}{/Shift}two');
            expect(ask).not.toHaveBeenCalled();
            expect(input).toHaveValue('one\ntwo');
        });

        it('does not submit on Enter while an input method is composing', async () => {
            renderAsk();
            const input = await screen.findByTestId('ask-input');
            await userEvent.type(input, 'ni');
            fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
            expect(ask).not.toHaveBeenCalled();
        });

        it('shrinks back to one line after a question is sent', async () => {
            ask.mockReturnValue(answered('ok'));
            renderAsk();
            const input = await screen.findByTestId('ask-input');
            scrollHeight.mockReturnValue(48);
            await userEvent.type(input, 'a question long enough to wrap');
            scrollHeight.mockReturnValue(24);
            await userEvent.keyboard('{Enter}');
            expect(input).toHaveValue('');
            expect(input.style.height).toBe('24px');
        });
    });
    describe('the questions-left count', () => {
        beforeEach(() => ask.mockImplementation(({ question }) => answered(`answer to ${question}`)));

        it('is not shown before the first question', async () => {
            renderAsk();
            await screen.findByTestId('ask-input');
            expect(screen.queryByTestId('ask-remaining')).toBeNull();
        });

        it('counts down as questions are asked', async () => {
            renderAsk();
            await screen.findByTestId('ask-input');
            await submit('q1');
            await screen.findByText('answer to q1');
            expect(screen.getByTestId('ask-remaining')).toHaveTextContent('5 questions left');
            for (let i = 2; i <= 5; i++) {
                await submit(`q${i}`);
                await screen.findByText(`answer to q${i}`);
            }
            expect(screen.getByTestId('ask-remaining')).toHaveTextContent('1 question left');
        });

        it('goes away when the conversation is finished', async () => {
            renderAsk();
            await screen.findByTestId('ask-input');
            for (let i = 1; i <= 6; i++) {
                await submit(`q${i}`);
                await screen.findByText(`answer to q${i}`);
            }
            await screen.findByTestId('ask-finished');
            expect(screen.queryByTestId('ask-remaining')).toBeNull();
        });

        it('goes away on Start over', async () => {
            renderAsk();
            await screen.findByTestId('ask-input');
            await submit('q1');
            await screen.findByText('answer to q1');
            await userEvent.click(screen.getByRole('button', { name: 'Start over' }));
            expect(screen.queryByTestId('ask-remaining')).toBeNull();
        });
    });
});
