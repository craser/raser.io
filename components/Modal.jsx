import styles from './Modal.module.scss'
import { createPortal } from "react-dom";
import { useRef } from "react";
import { useModalContext } from "@/components/modal/ModalProvider";
import useVisualViewportFit from "@/components/modal/useVisualViewportFit";

/**
 * Creates a modal dialog. Dismisses on ESC, clicking outside backdrop, or the close (X) button.
 * The close button is only shown on small (mobile) screens; see Modal.module.scss.
 * The backdrop tracks the visual viewport, so the modal stays on screen above the on-screen keyboard.
 * @param onDismiss
 * @param children
 * @returns {JSX.Element}
 * @constructor
 */
export default function Modal({ onDismiss, children, ...props }) {
    const modalRoot = useModalContext().getModalRoot();
    const backdropRef = useRef(null);
    useVisualViewportFit(backdropRef);

    // Stop clicks from propagating to the backdrop - the backdrop will interpret them as dismissal.
    function dialogClicked(e) {
        e.stopPropagation();
    }

    //
    function onKeyDown(e) {
        if (e.key === 'Escape') {
            onDismiss();
        }
    }

    const modalClassName = [styles.modal, props?.className].join(' ');
    return (
        <>
            {createPortal(
                <div ref={backdropRef} data-testid="modal-backdrop" className={styles.backdrop} onClick={onDismiss} onKeyDown={onKeyDown}>
                    <div data-testid="modal-content" className={modalClassName} onClick={dialogClicked} onKeyDown={onKeyDown}>
                        <button type="button" aria-label="Close" className={styles.closeButton} onClick={onDismiss}>
                            {/* Inline rather than lucide-react: tests mock lucide per-file, and every modal renders this. */}
                            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none"
                                 stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M18 6 6 18M6 6l12 12"/>
                            </svg>
                        </button>
                        {children}
                    </div>
                </div>,
                modalRoot
            )}
        </>
    )
}
