// ABOUTME: Checks that the default theme's secondary text colours meet WCAG AA contrast (4.5:1) on every
// ABOUTME: background they're drawn on: the panels and the hover/selected highlight (issue #120).

import { readFileSync } from 'node:fs';
import path from 'node:path';

const THEME = readFileSync(path.join(__dirname, '../../styles/themes/default.scss'), 'utf8');

/** The hex colour a custom property is set to in default.scss, e.g. themeColor('--theme-panel-bg') => '#1a1a1a'. */
function themeColor(name) {
    const match = THEME.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{3,6})\\b`));
    if (!match) {
        throw new Error(`${name} isn't set to a hex colour in default.scss`);
    }
    return match[1];
}

/** WCAG 2 relative luminance. */
function luminance(hex) {
    const full = hex.length === 4 ? `#${[...hex.slice(1)].map(c => c + c).join('')}` : hex;
    const [r, g, b] = [1, 3, 5].map(i => parseInt(full.slice(i, i + 2), 16) / 255)
        .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
}

const SECONDARY_TEXT = ['--theme-text-subtle', '--theme-color-subtext', '--theme-search-text-secondary'];
const BACKGROUNDS = ['--theme-panel-bg', '--theme-hover-bg', '--theme-modal-bg', '--theme-search-bg', '--theme-search-selected-bg'];

describe('default theme contrast', () => {
    it('computes contrast the WCAG way', () => {
        expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 1);
        expect(contrast('#707070', '#1a1a1a')).toBeCloseTo(3.51, 2); // the audit's failing pair
    });

    describe.each(SECONDARY_TEXT)('%s', (text) => {
        it.each(BACKGROUNDS)('is at least 4.5:1 on %s', (background) => {
            expect(contrast(themeColor(text), themeColor(background))).toBeGreaterThanOrEqual(4.5);
        });
    });
});

// Search and Ask outline the selected result and every focused control with --theme-search-selected-outline (#130).
describe('default theme focus outline', () => {
    const outline = THEME.match(/--theme-search-selected-outline:\s*([^;]+);/)[1].trim();

    it('is a solid line at least 2px wide', () => {
        const match = outline.match(/^(\d+)px solid (#[0-9a-fA-F]{3,6})$/);
        expect(match).not.toBeNull();
        expect(Number(match[1])).toBeGreaterThanOrEqual(2);
    });

    it.each(['--theme-search-bg', '--theme-search-selected-bg', '--theme-search-border'])(
        'is at least 3:1 against %s', (background) => {
            const colour = outline.match(/#[0-9a-fA-F]{3,6}/)[0];
            expect(contrast(colour, themeColor(background))).toBeGreaterThanOrEqual(3);
        });
});
