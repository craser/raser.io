// ABOUTME: The Ask the Archive modal: a question box, a streamed AI answer labeled as such, and links to the source posts.
// ABOUTME: The conversation (up to 6 questions) is kept in sessionStorage, so it survives closing and page loads;
// ABOUTME: closing still aborts a streaming answer, which is shown as cut off when Ask reopens.

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Modal from "@/components/Modal";
import { useAskContext } from "@/components/ask/AskProvider";
import { useAnalytics } from "@/components/analytics/AnalyticsProvider";
import { ask } from "@/lib/ask/askClient";
import { loadConversation, saveConversation } from "@/lib/ask/conversationStore";
import { getPostLink } from "@/lib/util/Links";
import BrainIcon from "@/components/ask/BrainIcon";
import styles from "./Ask.module.scss";

export const DISCLOSURE = 'My brain in a jar.';
export const MAX_QUESTIONS = 6;
const MAX_HISTORY = 2;
const MAX_ANSWER_CHARS = 2000;

const COPY = {
    minute: "That's a lot of questions in a short time. Give it a minute.",
    day: "That's the limit for today. Come back tomorrow, or try Search.",
    disabled: "Ask is switched off right now.",
    failed: "Something went wrong. Try again in a bit.",
    finished: "That's as far as this conversation goes. Start over to ask more.",
    interrupted: "This answer was cut off when Ask closed.",
};

function refusalMessage({ status, error }) {
    if (status === 429) return error === 'day' ? COPY.day : COPY.minute;
    if (status === 503) return COPY.disabled;
    return COPY.failed;
}

/** 'YYYY-MM-DD HH24:MI:SS.US' -> 'YYYY-MM-DD' */
function questionsLeft(asked) {
    const left = MAX_QUESTIONS - asked;
    return `${left} ${left === 1 ? 'question' : 'questions'} left`;
}

function formatDate(datePosted) {
    return String(datePosted ?? '').slice(0, 10);
}

function historyFrom(turns) {
    return turns
        .filter(turn => turn.answer && !turn.pending && !turn.interrupted)
        .slice(-MAX_HISTORY)
        .map(({ question, answer }) => ({ question, answer: answer.slice(0, MAX_ANSWER_CHARS) }));
}

function Turn({ turn, onSelectLink }) {
    return (
        <div className={styles.turn} data-testid="ask-turn">
            <div className={styles.question} data-testid="ask-question">{turn.question}</div>
            {turn.answer && <div className={styles.answer} data-testid="ask-answer">{turn.answer}</div>}
            {turn.message && <div className={styles.note} data-testid="ask-message">{turn.message}</div>}
            {turn.links?.length > 0 && (
                <ul className={styles.links} data-testid="ask-links">
                    {turn.links.map(link => (
                        <li key={link.entryId}>
                            <Link href={getPostLink(link)} onClick={() => onSelectLink(link)}>
                                <span className={styles.linkTitle}>{link.title}</span>
                                <span className={styles.linkDate}>{formatDate(link.datePosted)}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
            {turn.notice && <div className={styles.notice} data-testid="ask-notice">{turn.notice}</div>}
        </div>
    );
}

/**
 * A turn still marked pending was streaming when Ask closed or the page changed, and that request
 * was aborted; show what arrived as cut off.
 */
function restoreTurns() {
    return loadConversation().map(turn => (turn.pending
        ? { ...turn, pending: false, interrupted: true, notice: COPY.interrupted }
        : turn));
}

function AskPanel() {
    const askContext = useAskContext();
    const analytics = useAnalytics();
    const [turns, setTurns] = useState(restoreTurns);
    const [startedOver, setStartedOver] = useState(0);
    const [busy, setBusy] = useState(false);
    const inputRef = useRef(null);
    const startOverRef = useRef(null);
    const endRef = useRef(null);
    const controllerRef = useRef(null);

    useEffect(() => {
        inputRef.current?.focus();
        return () => controllerRef.current?.abort();
    }, []);

    useEffect(() => {
        endRef.current?.scrollIntoView?.({ block: 'end' });
        saveConversation(turns);
    }, [turns]);

    useEffect(() => {
        if (startedOver) inputRef.current?.focus();
    }, [startedOver]);

    const update = (index, changes) => setTurns(current => current.map((turn, i) => (
        i === index ? { ...turn, ...(typeof changes === 'function' ? changes(turn) : changes) } : turn
    )));

    async function submit(e) {
        e.preventDefault();
        const question = inputRef.current.value.trim();
        if (!question) {
            // Nothing to ask: send the reader back to the box to type something.
            inputRef.current.focus();
            return;
        }
        if (busy || turns.length >= MAX_QUESTIONS) return;

        const history = historyFrom(turns);
        const index = turns.length;
        const controller = new AbortController();
        controllerRef.current = controller;
        inputRef.current.value = '';
        fitToContent();
        analytics.fireUiEngagement('ask', 'question');
        setTurns(current => [...current, { question, answer: '', links: [], message: null, notice: null, pending: true, interrupted: false }]);
        setBusy(true);

        try {
            let finished = false;
            for await (const event of ask({ question, history, signal: controller.signal })) {
                if (controller.signal.aborted) return;
                if (event.type === 'delta') {
                    update(index, turn => ({ answer: turn.answer + event.text }));
                } else if (event.type === 'done') {
                    finished = true;
                    update(index, { links: event.links ?? [], message: event.message ?? null });
                } else if (event.type === 'refused') {
                    finished = true;
                    update(index, { notice: refusalMessage(event) });
                } else if (event.type === 'error') {
                    finished = true;
                    update(index, { notice: COPY.failed });
                }
            }
            if (!finished && !controller.signal.aborted) {
                update(index, { notice: COPY.failed });
            }
        } catch (error) {
            if (!controller.signal.aborted) {
                console.error('Ask failed', error);
                update(index, { notice: COPY.failed });
            }
        } finally {
            if (!controller.signal.aborted) {
                update(index, { pending: false });
                setBusy(false);
                inputRef.current?.focus();
            }
        }
    }

    // Sized to its text; the stylesheet caps it at two lines, and it grows upward because the form sits at the bottom.
    function fitToContent() {
        const input = inputRef.current;
        if (!input) return;
        input.style.height = 'auto';
        input.style.height = `${input.scrollHeight}px`;
    }

    // Enter asks; Shift+Enter adds a line. An input method's Enter only confirms what it is composing.
    function submitOnEnter(e) {
        if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
        e.preventDefault();
        e.currentTarget.form.requestSubmit();
    }

    const selectLink = (link) => {
        analytics.fireUiEngagement('ask', 'select result', { entryId: link.entryId });
        askContext.showAskUi(false);
    };

    // Finished once the last answer is in: while it streams, the row keeps its (disabled) Ask button.
    const finished = turns.length >= MAX_QUESTIONS && !busy;

    // The question box is gone once the conversation is finished, so focus moves to the button that replaces Ask.
    useEffect(() => {
        if (finished) startOverRef.current?.focus();
    }, [finished]);

    const startOver = () => {
        analytics.fireUiEngagement('ask', 'start over');
        setTurns([]);
        setStartedOver(count => count + 1);
    };


    return (
        <div data-testid="ask-ui" className={styles.askInterface}>
            <div className={styles.disclosure} data-testid="ask-disclosure">
                <BrainIcon className={styles.mark}/>
                <span>{DISCLOSURE}</span>
            </div>
            {/* A live region, busy while an answer streams: screen readers wait for the answer to finish, then
                read the new turn once, rather than every fragment as it arrives. */}
            <div className={styles.conversation} aria-live="polite" aria-busy={busy} data-testid="ask-conversation">
                {turns.length === 0 && (
                    <div className={styles.intro}>Ask about anything Chris has written about.</div>
                )}
                {turns.map((turn, i) => <Turn key={i} turn={turn} onSelectLink={selectLink}/>)}
                <div ref={endRef}/>
            </div>
            {/* Outside the conversation, so neither is read out with each answer. They're never shown together. */}
            <div className={styles.toolbar}>
                <p role="status" className={styles.status} data-testid="ask-status">{busy ? 'Answering…' : ''}</p>
                {!busy && turns.length > 0 && !finished && (
                    <button type="button" className={styles.startOver} onClick={startOver}>Start over</button>
                )}
                {turns.length > 0 && !finished && (
                    <span className={styles.remaining} data-testid="ask-remaining">{questionsLeft(turns.length)}</span>
                )}
            </div>
            {finished ? (
                <div className={styles.form} data-testid="ask-finished">
                    <p className={styles.finished}>{COPY.finished}</p>
                    <button ref={startOverRef} type="button" className={styles.submit} onClick={startOver}>Start Over</button>
                </div>
            ) : (
                <form className={styles.form} onSubmit={submit}>
                    <textarea
                        ref={inputRef}
                        rows={1}
                        className={styles.input}
                        onInput={fitToContent}
                        onKeyDown={submitOnEnter}
                        data-testid="ask-input"
                        aria-label="Your question"
                        placeholder="Ask a question_"
                        maxLength={500}
                        autoComplete="off"
                    />
                    <button type="submit" className={styles.submit} data-testid="ask-submit" disabled={busy}>Ask</button>
                </form>
            )}
        </div>
    );
}

export default function Ask() {
    const askContext = useAskContext();
    if (!askContext.isUiVisible()) {
        return null;
    }
    return (
        <Modal label="Ask" onDismiss={() => askContext.showAskUi(false)}>
            <AskPanel/>
        </Modal>
    );
}
