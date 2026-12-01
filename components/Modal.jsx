// ABOUTME: A modal dialog: a native <dialog> opened with showModal(), so the browser makes the page behind it inert,
// ABOUTME: keeps focus inside it and dismisses it on Escape. Closing returns focus to whatever opened it.
import styles from './Modal.module.scss'
import { createPortal } from "react-dom";
import { useLayoutEffect, useRef } from "react";
import { useModalContext } from "@/components/modal/ModalProvider";
import useVisualViewportFit from "@/components/modal/useVisualViewportFit";

/**
 * Shows its children in a modal <dialog> for as long as it's rendered. The owner decides when it closes:
 * Escape, a click on the backdrop and the close (X) button each call onDismiss, and the owner then stops
 * rendering the Modal.
 *
 * The dialog follows the visual viewport, so it stays on screen above the on-screen keyboard.
 *
 * @param label the dialog's accessible name, announced when it opens (e.g. "Search posts")
 * @param onDismiss called when the reader asks to close the dialog
 * @param className added to the <dialog>, e.g. to size it
 */
export default function Modal({ label, onDismiss, className, children }) {
    const modalRoot = useModalContext().getModalRoot();
    const dialogRef = useRef(null);
    // The dialog's event listeners outlive a render, so they read the latest onDismiss from here.
    const onDismissRef = useRef(onDismiss);
    useLayoutEffect(() => {
        onDismissRef.current = onDismiss;
    }, [onDismiss]);
    useVisualViewportFit(dialogRef);

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) {
            return undefined;
        }
        const opener = document.activeElement;
        // Escape fires 'cancel'. The owner closes the dialog by no longer rendering it, so keep it open
        // until then. If the browser closes it anyway (it may, after repeated Escapes), ask all the same.
        const cancelled = (e) => {
            e.preventDefault();
            onDismissRef.current?.();
        };
        // 'close' arrives a task after close(). If the dialog is open again by then, it's a stale event from
        // an earlier close(), e.g. StrictMode cleaning up and re-running this effect, not a dismissal.
        const closed = () => {
            if (!dialog.open) {
                onDismissRef.current?.();
            }
        };
        dialog.addEventListener('cancel', cancelled);
        dialog.addEventListener('close', closed);
        dialog.showModal();
        return () => {
            dialog.removeEventListener('cancel', cancelled);
            dialog.removeEventListener('close', closed);
            if (dialog.open) {
                dialog.close();
            }
            if (opener instanceof HTMLElement && opener.isConnected) {
                opener.focus();
            }
        };
    }, [modalRoot]);

    // A click on the ::backdrop is dispatched to the <dialog> itself; clicks on its content land on the content.
    function clicked(e) {
        if (e.target === dialogRef.current) {
            onDismiss();
        }
    }

    if (!modalRoot) {
        return null;
    }
    return createPortal(
        <dialog ref={dialogRef} aria-label={label} data-testid="modal"
                className={[styles.modal, className].filter(Boolean).join(' ')} onClick={clicked}>
            <button type="button" aria-label="Close" className={styles.closeButton} onClick={onDismiss}>
                {/* Inline rather than lucide-react: tests mock lucide per-file, and every modal renders this. */}
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none"
                     stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 6 6 18M6 6l12 12"/>
                </svg>
            </button>
            {children}
        </dialog>,
        modalRoot
    );
}
