// ABOUTME: Tests Modal, a native <dialog> opened with showModal(): its name, the ways to dismiss it,
// ABOUTME: returning focus to whatever opened it, and fitting it to the visual viewport above the on-screen keyboard.
import React, { StrictMode, useEffect, useState } from 'react';
import Modal from "@/components/Modal";
import { act, render, screen } from "@testing-library/react";
import '@testing-library/jest-dom';
import { userEvent } from "@testing-library/user-event";
import ModalProvider from "@/components/modal/ModalProvider";

// The Modal portals into the ModalProvider's root, which only exists after the first render.
function AfterFirstRender({ children }) {
    const [show, setShow] = useState(false);
    useEffect(() => {
        setShow(true);
    }, []);
    return <>{show && children}</>;
}

function renderScaffold({ onDismiss = () => false, label = 'Example' } = {}) {
    return render(
        <ModalProvider>
            <AfterFirstRender>
                <Modal onDismiss={onDismiss} label={label}>
                    <p>I want to be an Air Force Ranger!</p>
                </Modal>
            </AfterFirstRender>
        </ModalProvider>
    );
}

describe('Modal', () => {
    beforeEach(() => {
        HTMLDialogElement.prototype.showModal.mockClear();
        HTMLDialogElement.prototype.close.mockClear();
    });

    it('renders its content in an open dialog named by its label', () => {
        renderScaffold({ label: 'Search posts' });
        const dialog = screen.getByRole('dialog', { name: 'Search posts' });
        expect(dialog.tagName).toBe('DIALOG');
        expect(dialog).toHaveAttribute('open');
        expect(dialog).toHaveTextContent('I want to be an Air Force Ranger!');
    });

    it('opens as a modal dialog, so the page behind it is inert', () => {
        renderScaffold();
        expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
        expect(HTMLDialogElement.prototype.showModal.mock.instances[0]).toBe(screen.getByRole('dialog'));
    });

    it('asks to be dismissed on Escape, and stays open until it is', async () => {
        const onDismiss = jest.fn();
        renderScaffold({ onDismiss });
        await userEvent.click(screen.getByText('I want to be an Air Force Ranger!'));
        await userEvent.keyboard('{Escape}');
        expect(onDismiss).toHaveBeenCalledTimes(1);
        // The owner decides: Escape doesn't close the dialog out from under React.
        expect(screen.getByRole('dialog')).toHaveAttribute('open');
    });

    it('asks to be dismissed if the browser closes it anyway', async () => {
        const onDismiss = jest.fn();
        renderScaffold({ onDismiss });
        act(() => screen.getByRole('dialog').close());
        await act(() => new Promise(resolve => setTimeout(resolve, 0))); // let the 'close' event arrive
        expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it('dismisses on a click on the backdrop', async () => {
        const onDismiss = jest.fn();
        renderScaffold({ onDismiss });
        // A click on the ::backdrop is dispatched to the <dialog> itself.
        await userEvent.click(screen.getByRole('dialog'));
        expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it('does not dismiss on a click on its content', async () => {
        const onDismiss = jest.fn();
        renderScaffold({ onDismiss });
        await userEvent.click(screen.getByText('I want to be an Air Force Ranger!'));
        expect(onDismiss).not.toHaveBeenCalled();
    });

    it('has a close button that dismisses it', async () => {
        const onDismiss = jest.fn();
        renderScaffold({ onDismiss });
        await userEvent.click(screen.getByRole('button', { name: 'Close' }));
        expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it('closes the dialog when it is removed, without asking to be dismissed again', async () => {
        const onDismiss = jest.fn();
        const { unmount } = renderScaffold({ onDismiss });
        const dialog = screen.getByRole('dialog');
        unmount();
        await act(() => new Promise(resolve => setTimeout(resolve, 0))); // let the 'close' event arrive
        expect(HTMLDialogElement.prototype.close.mock.instances).toContain(dialog);
        expect(onDismiss).not.toHaveBeenCalled();
    });

    it('stays open when its effects are re-run, as StrictMode does in development', async () => {
        // StrictMode mounts, cleans up and mounts again. The cleanup's close() fires 'close' a task later,
        // by which time the dialog is open again; that late event must not count as a dismissal.
        const onDismiss = jest.fn();
        render(
            <StrictMode>
                <ModalProvider>
                    <AfterFirstRender>
                        <Modal onDismiss={onDismiss} label="Example">Content</Modal>
                    </AfterFirstRender>
                </ModalProvider>
            </StrictMode>
        );
        await act(() => new Promise(resolve => setTimeout(resolve, 0)));
        expect(onDismiss).not.toHaveBeenCalled();
        expect(screen.getByRole('dialog')).toHaveAttribute('open');
    });

    it('returns focus to whatever opened it once it closes', async () => {
        function Opener() {
            const [open, setOpen] = useState(false);
            return (
                <>
                    <button type="button" onClick={() => setOpen(true)}>Open</button>
                    {open && (
                        <Modal label="Example" onDismiss={() => setOpen(false)}>
                            <input aria-label="Inside"/>
                        </Modal>
                    )}
                </>
            );
        }
        render(<ModalProvider><AfterFirstRender><Opener/></AfterFirstRender></ModalProvider>);

        const opener = screen.getByRole('button', { name: 'Open' });
        await userEvent.click(opener);
        await userEvent.click(screen.getByRole('textbox', { name: 'Inside' }));
        await userEvent.keyboard('{Escape}');

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(opener).toHaveFocus();
    });
});

describe('Modal and the visual viewport', () => {
    // The on-screen keyboard shrinks the visual viewport, not the layout viewport that vh and
    // position: fixed follow; so the dialog is sized and placed from window.visualViewport.
    function fakeVisualViewport({ height, offsetTop = 0 }) {
        const target = new EventTarget();
        target.height = height;
        target.offsetTop = offsetTop;
        target.addEventListener = jest.fn(target.addEventListener.bind(target));
        target.removeEventListener = jest.fn(target.removeEventListener.bind(target));
        return target;
    }

    function installVisualViewport(value) {
        Object.defineProperty(window, 'visualViewport', { configurable: true, value });
    }

    afterEach(() => {
        delete window.visualViewport;
    });

    const dialogVar = (name) => screen.getByRole('dialog').style.getPropertyValue(name);

    it('sizes and places the dialog to the visual viewport', () => {
        installVisualViewport(fakeVisualViewport({ height: 700, offsetTop: 0 }));
        renderScaffold();
        expect(dialogVar('--modal-viewport-height')).toBe('700px');
        expect(dialogVar('--modal-viewport-top')).toBe('0px');
    });

    it('follows the visual viewport when the keyboard opens and the page scrolls', () => {
        const viewport = fakeVisualViewport({ height: 700 });
        installVisualViewport(viewport);
        renderScaffold();

        act(() => {
            viewport.height = 380;
            viewport.dispatchEvent(new Event('resize'));
        });
        expect(dialogVar('--modal-viewport-height')).toBe('380px');

        act(() => {
            viewport.offsetTop = 120;
            viewport.dispatchEvent(new Event('scroll'));
        });
        expect(dialogVar('--modal-viewport-top')).toBe('120px');
    });

    it('stops listening once the modal closes', () => {
        const viewport = fakeVisualViewport({ height: 700 });
        installVisualViewport(viewport);
        const { unmount } = renderScaffold();
        unmount();
        expect(viewport.removeEventListener).toHaveBeenCalledWith('resize', expect.any(Function));
        expect(viewport.removeEventListener).toHaveBeenCalledWith('scroll', expect.any(Function));
    });

    it('leaves the CSS fallback in place where there is no visual viewport API', () => {
        delete window.visualViewport;
        renderScaffold();
        expect(dialogVar('--modal-viewport-height')).toBe('');
    });
});
