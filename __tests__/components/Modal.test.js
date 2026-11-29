import React, { useEffect, useState } from 'react';
import Modal from "@/components/Modal";
import { act, render } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import ModalProvider from "@/components/modal/ModalProvider";

function ExampleComponent({ children }) {
    const [show, setShow] = useState(false);
    useEffect(() => {
        setShow(true);
    }, []);

    return (
        <>{show && children}</>
    )
}

function renderScaffold({ onDismiss = () => false }) {
    return render(
        <ModalProvider>
            <ExampleComponent>
                <Modal onDismiss={onDismiss}>
                    I want to be an Air Force Ranger!
                </Modal>
            </ExampleComponent>
        </ModalProvider>
    );
}

describe('Modal', () => {
    it('renders a modal', () => {
        const { getByText } = renderScaffold({});
        expect(getByText('I want to be an Air Force Ranger!')).not.toBeNull();
    });

    it('dismisses on backdrop click', async () => {
        const onDismiss = jest.fn();
        const { getByTestId } = renderScaffold({ onDismiss });
        await userEvent.click(getByTestId('modal-backdrop'));
        expect(onDismiss).toHaveBeenCalled();
    });

    it('dismisses on ESC key', async () => {
        const onDismiss = jest.fn();
        const { getByTestId } = renderScaffold({ onDismiss });
        await userEvent.type(getByTestId('modal-backdrop'), '{esc}');
        expect(onDismiss).toHaveBeenCalled();
    });

    it('stops propagation on dialog click', async () => {
        const onDismiss = jest.fn();
        const { getByText } = renderScaffold({ onDismiss });
        await userEvent.click(getByText('I want to be an Air Force Ranger!'));
        expect(onDismiss).not.toHaveBeenCalled();
    });

    it('renders a close button that dismisses the modal', async () => {
        const onDismiss = jest.fn();
        const { getByRole } = renderScaffold({ onDismiss });
        await userEvent.click(getByRole('button', { name: 'Close' }));
        expect(onDismiss).toHaveBeenCalledTimes(1);
    });
})

describe('Modal and the visual viewport', () => {
    // The on-screen keyboard shrinks the visual viewport, not the layout viewport that vh and
    // position: fixed follow; so the backdrop is sized and placed from window.visualViewport.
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

    const backdropVar = (getByTestId, name) => getByTestId('modal-backdrop').style.getPropertyValue(name);

    it('sizes and places the backdrop to the visual viewport', () => {
        installVisualViewport(fakeVisualViewport({ height: 700, offsetTop: 0 }));
        const { getByTestId } = renderScaffold({});
        expect(backdropVar(getByTestId, '--modal-viewport-height')).toBe('700px');
        expect(backdropVar(getByTestId, '--modal-viewport-top')).toBe('0px');
    });

    it('follows the visual viewport when the keyboard opens and the page scrolls', () => {
        const viewport = fakeVisualViewport({ height: 700 });
        installVisualViewport(viewport);
        const { getByTestId } = renderScaffold({});

        act(() => {
            viewport.height = 380;
            viewport.dispatchEvent(new Event('resize'));
        });
        expect(backdropVar(getByTestId, '--modal-viewport-height')).toBe('380px');

        act(() => {
            viewport.offsetTop = 120;
            viewport.dispatchEvent(new Event('scroll'));
        });
        expect(backdropVar(getByTestId, '--modal-viewport-top')).toBe('120px');
    });

    it('stops listening once the modal closes', () => {
        const viewport = fakeVisualViewport({ height: 700 });
        installVisualViewport(viewport);
        const { unmount } = renderScaffold({});
        unmount();
        expect(viewport.removeEventListener).toHaveBeenCalledWith('resize', expect.any(Function));
        expect(viewport.removeEventListener).toHaveBeenCalledWith('scroll', expect.any(Function));
    });

    it('leaves the CSS fallback in place where there is no visual viewport API', () => {
        delete window.visualViewport;
        const { getByTestId } = renderScaffold({});
        expect(backdropVar(getByTestId, '--modal-viewport-height')).toBe('');
    });
});
