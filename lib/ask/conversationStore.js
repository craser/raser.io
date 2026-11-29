// ABOUTME: Keeps the Ask the Archive conversation in sessionStorage, so it lasts for the browser session
// ABOUTME: across closing the modal and loading new pages. Storage that is blocked, full or corrupt reads as empty.

const KEY = 'raser.io.ask.conversation';

const isString = (value) => typeof value === 'string';
const orNull = (value) => (isString(value) ? value : null);

function cleanLink(link) {
    if (!link || typeof link !== 'object' || !Number.isInteger(link.entryId)) return null;
    return { entryId: link.entryId, title: String(link.title ?? ''), datePosted: String(link.datePosted ?? '') };
}

function cleanTurn(turn) {
    if (!turn || typeof turn !== 'object' || !isString(turn.question)) return null;
    return {
        question: turn.question,
        answer: isString(turn.answer) ? turn.answer : '',
        links: Array.isArray(turn.links) ? turn.links.map(cleanLink).filter(Boolean) : [],
        message: orNull(turn.message),
        notice: orNull(turn.notice),
        pending: turn.pending === true,
        interrupted: turn.interrupted === true,
    };
}

/**
 * @returns {object[]} the stored turns, or [] when there are none or they can't be read
 */
export function loadConversation() {
    try {
        const raw = window.sessionStorage.getItem(KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.map(cleanTurn).filter(Boolean) : [];
    } catch {
        return [];
    }
}

/** Stores the turns, or forgets the conversation when there are none. Failures are ignored. */
export function saveConversation(turns) {
    try {
        if (turns.length === 0) {
            window.sessionStorage.removeItem(KEY);
        } else {
            window.sessionStorage.setItem(KEY, JSON.stringify(turns));
        }
    } catch {
        // Private mode, full or blocked storage: the conversation just won't outlive this modal.
    }
}
