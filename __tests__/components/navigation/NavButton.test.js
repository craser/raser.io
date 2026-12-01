// ABOUTME: Tests NavButton, the header's icon buttons (Search, Ask): named by their text label, with the icon
// ABOUTME: itself hidden from screen readers, since it only repeats the label (#125).

import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { NavButton } from '@/components/navigation/NavButton';

const Icon = (props) => <svg data-testid="icon" {...props}/>;

describe('NavButton', () => {
    it('is a button named by its label', () => {
        render(<NavButton Icon={Icon}>Search</NavButton>);
        expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument();
    });

    it('hides its icon from screen readers', () => {
        render(<NavButton Icon={Icon}>Search</NavButton>);
        expect(screen.getByTestId('icon')).toHaveAttribute('aria-hidden', 'true');
    });
});
