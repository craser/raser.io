// ABOUTME: Tests MapPageLayout's page frame: a "Skip to content" link first, pointing at the focusable <main>.

import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { userEvent } from '@testing-library/user-event';
import MapPageLayout from '@/components/templates/MapPageLayout';

describe('MapPageLayout', () => {
    it('offers "Skip to content" as the first thing Tab reaches, pointing at <main>', async () => {
        render(<MapPageLayout><p>map</p></MapPageLayout>);
        await userEvent.tab();
        const skip = screen.getByRole('link', { name: 'Skip to content' });
        expect(skip).toHaveFocus();
        const main = screen.getByRole('main');
        expect(skip).toHaveAttribute('href', `#${main.id}`);
        expect(main).toHaveAttribute('tabindex', '-1');
    });
});
