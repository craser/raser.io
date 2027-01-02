// Mock scrollIntoView - not implemented in jsdom. Absent entirely under the node
// test environment, which the server-side data and route tests run in.
if (typeof Element !== 'undefined') {
    Element.prototype.scrollIntoView = jest.fn();
}

// jsdom has <dialog> but not showModal() or close(). This stands in for the browser's own: showModal()
// opens the dialog, Escape anywhere in the document then fires a cancelable 'cancel' on it and closes it
// unless that's prevented, and close() fires 'close' in a later task, as browsers do. Focus handling and
// the top layer aren't modelled.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
    const escapeHandlers = new WeakMap();
    HTMLDialogElement.prototype.showModal = jest.fn(function showModal() {
        const dialog = this;
        const onEscape = (event) => {
            if (event.key === 'Escape' && dialog.open && dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) {
                dialog.close();
            }
        };
        escapeHandlers.set(dialog, onEscape);
        dialog.ownerDocument.addEventListener('keydown', onEscape);
        dialog.setAttribute('open', '');
    });
    HTMLDialogElement.prototype.close = jest.fn(function close() {
        if (!this.open) {
            return;
        }
        this.ownerDocument.removeEventListener('keydown', escapeHandlers.get(this));
        escapeHandlers.delete(this);
        this.removeAttribute('open');
        setTimeout(() => this.dispatchEvent(new Event('close')), 0);
    });
}

// jsdom has no PointerEvent, so fireEvent.pointerMove() would send a plain Event without clientX and the like.
// A MouseEvent carries the coordinates; the pointer-only fields (pointerId, pointerType...) aren't modelled.
if (typeof window !== 'undefined' && typeof window.PointerEvent === 'undefined') {
    window.PointerEvent = class PointerEvent extends MouseEvent {};
}

// mock out console so we're not spewing to test logs
global.console = ((original) => ({
    ...original,
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    debug: jest.fn(),
    test: original
}))(global.console);
