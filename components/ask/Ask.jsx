// ABOUTME: The Ask the Archive modal: a question box, a streamed AI answer labeled as such, and links to the source posts.
// ABOUTME: The conversation (up to 6 questions) lives in AskPanel, so closing the modal aborts any request and clears it.

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Modal from "@/components/Modal";
import { useAskContext } from "@/components/ask/AskProvider";
import { useAnalytics } from "@/components/analytics/AnalyticsProvider";
import { ask } from "@/lib/ask/askClient";
import { getPostLink } from "@/lib/util/Links";
import BrainIcon from "@/components/ask/BrainIcon";
import styles from "./Ask.module.scss";

export const DISCLOSURE = 'I put my brain in a jar and plugged in a USB cable, which is about as reliable as it sounds.';
export const MAX_QUESTIONS = 6;
const MAX_HISTORY = 2;
const MAX_ANSWER_CHARS = 2000;

const COPY = {
    minute: "That's a lot of questions in a short time. Give it a minute.",
    day: "That's the limit for today. Come back tomorrow, or try Search.",
    disabled: "Ask is switched off right now.",
    failed: "Something went wrong. Try again in a bit.",
    finished: "That's as far as this conversation goes. Close and start a new one.",
};

function refusalMessage({ status, error }) {
    if (status === 429) return error === 'day' ? COPY.day : COPY.minute;
    if (status === 503) return COPY.disabled;
    return COPY.failed;
}

/** 'YYYY-MM-DD HH24:MI:SS.US' -> 'YYYY-MM-DD' */
function formatDate(datePosted) {
    return String(datePosted ?? '').slice(0, 10);
}

function historyFrom(turns) {
    return turns
        .filter(turn => turn.answer)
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

function AskPanel() {
    const askContext = useAskContext();
    const analytics = useAnalytics();
    const [turns, setTurns] = useState([]);
    const [busy, setBusy] = useState(false);
    const inputRef = useRef(null);
    const endRef = useRef(null);
    const controllerRef = useRef(null);

    useEffect(() => {
        inputRef.current?.focus();
        return () => controllerRef.current?.abort();
    }, []);

    useEffect(() => {
        endRef.current?.scrollIntoView?.({ block: 'end' });
    }, [turns]);

    const update = (index, changes) => setTurns(current => current.map((turn, i) => (
        i === index ? { ...turn, ...(typeof changes === 'function' ? changes(turn) : changes) } : turn
    )));

    async function submit(e) {
        e.preventDefault();
        const question = inputRef.current.value.trim();
        if (!question || busy || turns.length >= MAX_QUESTIONS) return;

        const history = historyFrom(turns);
        const index = turns.length;
        const controller = new AbortController();
        controllerRef.current = controller;
        inputRef.current.value = '';
        analytics.fireUiEngagement('ask', 'question');
        setTurns(current => [...current, { question, answer: '', links: [], message: null, notice: null }]);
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
                setBusy(false);
                inputRef.current?.focus();
            }
        }
    }

    const selectLink = (link) => {
        analytics.fireUiEngagement('ask', 'select result', { entryId: link.entryId });
        askContext.showAskUi(false);
    };

    const finished = turns.length >= MAX_QUESTIONS;

    return (
        <div data-testid="ask-ui" className={styles.askInterface}>
            <div className={styles.disclosure} data-testid="ask-disclosure">
                <BrainIcon className={styles.mark}/>
                <span>{DISCLOSURE}</span>
            </div>
            <div className={styles.conversation} aria-live="polite" data-testid="ask-conversation">
                {turns.length === 0 && (
                    <div className={styles.intro}>Ask about anything Chris has written about.</div>
                )}
                {turns.map((turn, i) => <Turn key={i} turn={turn} onSelectLink={selectLink}/>)}
                {busy && <div className={styles.thinking} data-testid="ask-busy">…</div>}
                <div ref={endRef}/>
            </div>
            {finished ? (
                <div className={styles.finished} data-testid="ask-finished">{COPY.finished}</div>
            ) : (
                <form className={styles.form} onSubmit={submit}>
                    <input
                        ref={inputRef}
                        type="text"
                        className={styles.input}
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
        <Modal onDismiss={() => askContext.showAskUi(false)}>
            <AskPanel/>
        </Modal>
    );
}
