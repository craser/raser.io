// ABOUTME: Keeps an element sized and placed to the visual viewport, the part of the page actually on screen.
// ABOUTME: The on-screen keyboard shrinks the visual viewport but not vh or position: fixed, which would hide a modal's input.
import { useLayoutEffect } from 'react';

/**
 * Sets --modal-viewport-height and --modal-viewport-top (in px) on the referenced element, and keeps
 * them current as the keyboard opens or closes and the browser scrolls to the focused field. Where
 * window.visualViewport is missing nothing is set, and the CSS fallbacks apply.
 *
 * @param ref {{current: HTMLElement|null}} the element to fit, e.g. a fixed-position backdrop
 */
export default function useVisualViewportFit(ref) {
    useLayoutEffect(() => {
        const viewport = window.visualViewport;
        const element = ref.current;
        if (!viewport || !element) {
            return undefined;
        }
        const fit = () => {
            element.style.setProperty('--modal-viewport-height', `${viewport.height}px`);
            element.style.setProperty('--modal-viewport-top', `${viewport.offsetTop}px`);
        };
        fit();
        viewport.addEventListener('resize', fit);
        viewport.addEventListener('scroll', fit);
        return () => {
            viewport.removeEventListener('resize', fit);
            viewport.removeEventListener('scroll', fit);
        };
    }, [ref]);
}
