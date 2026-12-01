// ABOUTME: A component that displays text with a terminal-style scramble animation.
// ABOUTME: Characters cycle through random glyphs before settling on the final text.

import React, { useState, useEffect, useRef } from 'react';

// Characters used during the scramble effect - mix of letters, numbers, and block chars
const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789█▓░│─┌┐└┘';

function prefersReducedMotion() {
    return typeof window !== 'undefined'
        && typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Displays text with a scramble animation effect.
 *
 * trigger="change" (default): characters scramble then resolve whenever the text prop changes.
 * trigger="visible": the text renders as-is until the element first scrolls into view, then
 * scrambles and resolves once. Without IntersectionObserver support it never animates.
 *
 * No animation runs when the user prefers reduced motion.
 *
 * While it scrambles, the text is hidden from screen readers, which would otherwise read out random glyphs.
 * Once it settles it's exposed again, so inside a live region the final text is announced once.
 *
 * @param {string} text - The final text to display
 * @param {number} duration - Animation duration in ms (default 1000)
 * @param {'change'|'visible'} trigger - What starts the animation (default 'change')
 */
export default function ScrambleText({ text, duration = 1000, trigger = 'change' }) {
    // The latest animation frame, tagged with the text it is scrambling.
    const [frame, setFrame] = useState(null);
    const [hasBeenSeen, setHasBeenSeen] = useState(false);
    const elementRef = useRef(null);
    const animationRef = useRef(null);
    const startTimeRef = useRef(null);

    // In visible mode, wait for the first time the element enters the viewport.
    useEffect(() => {
        if (trigger !== 'visible' || typeof window.IntersectionObserver === 'undefined') {
            return;
        }
        const observer = new window.IntersectionObserver((entries) => {
            if (entries.some(entry => entry.isIntersecting)) {
                observer.disconnect();
                setHasBeenSeen(true);
            }
        });
        observer.observe(elementRef.current);
        return () => observer.disconnect();
    }, [trigger]);

    // Empty text has nothing to scramble; otherwise animate unless still waiting to be seen
    // or the user prefers reduced motion.
    const animates = Boolean(text) && !(trigger === 'visible' && !hasBeenSeen) && !prefersReducedMotion();
    const displayText = animates && frame?.text === text ? frame.value : text;
    const settled = !animates || (frame?.text === text && frame.value === text);

    useEffect(() => {
        // Cancel any existing animation
        if (animationRef.current) {
            cancelAnimationFrame(animationRef.current);
        }

        if (!animates) {
            return;
        }

        startTimeRef.current = Date.now();

        const animate = () => {
            const elapsed = Date.now() - startTimeRef.current;
            const progress = Math.min(elapsed / duration, 1);

            if (progress >= 1) {
                // Animation complete - show final text
                setFrame({ text, value: text });
                return;
            }

            // Build scrambled text
            // Characters resolve left-to-right with some randomness
            const chars = text.split('').map((char, index) => {
                // Preserve spaces
                if (char === ' ') {
                    return ' ';
                }

                // Calculate when this character should resolve
                // Earlier characters resolve sooner, with some randomness
                const charProgress = (index / text.length) * 0.7; // Base progress threshold
                const resolveAt = charProgress + (Math.random() * 0.3); // Add randomness

                if (progress > resolveAt) {
                    return char; // Show final character
                }

                // Show random scramble character
                return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
            });

            setFrame({ text, value: chars.join('') });
            animationRef.current = requestAnimationFrame(animate);
        };

        animationRef.current = requestAnimationFrame(animate);

        return () => {
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
        };
    }, [text, duration, animates]);

    return (
        <span ref={elementRef} data-testid="scramble-text" aria-hidden={settled ? undefined : 'true'}>{displayText}</span>
    );
}
