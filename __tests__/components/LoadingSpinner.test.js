// ABOUTME: Tests that the loading spinner is a status that screen readers announce as "Loading" (issue #127),
// ABOUTME: rather than by the spinner library's internal name.

import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import LoadingSpinner from '@/components/LoadingSpinner';

describe('LoadingSpinner', () => {
    it('is a status named "Loading"', () => {
        render(<LoadingSpinner/>);
        expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    });

    it('is the only status, so it is announced once', () => {
        render(<LoadingSpinner/>);
        expect(screen.getAllByRole('status')).toHaveLength(1);
    });
});
