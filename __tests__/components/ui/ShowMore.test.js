// ABOUTME: Tests ShowMore, a native <details> disclosure: its children stay hidden behind a "more" summary
// ABOUTME: until it's opened, and the summary reads "less" while they're shown.

import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { userEvent } from '@testing-library/user-event';
import ShowMore from '@/components/ui/ShowMore';

jest.mock('lucide-react', () => ({
    ChevronUp: (props) => <b data-testid="chevron-up" {...props}/>,
    ChevronDown: (props) => <b data-testid="chevron-down" {...props}/>,
}));

function renderShowMore() {
    return render(<ShowMore><a href="/somewhere">DUMMY_LINK</a></ShowMore>);
}

const details = () => screen.getByTestId('show-more');
const summary = () => details().querySelector(':scope > summary');

describe('ShowMore', () => {
    it('is a <details> disclosure with a "more" summary', () => {
        renderShowMore();
        expect(details().tagName).toBe('DETAILS');
        expect(summary()).toHaveTextContent('more');
    });

    it('starts closed, with its content hidden', () => {
        renderShowMore();
        expect(details()).not.toHaveAttribute('open');
        expect(screen.getByText('DUMMY_LINK')).not.toBeVisible();
    });

    it('shows its content, and reads "less", once the summary is clicked', async () => {
        renderShowMore();
        await userEvent.click(summary());
        expect(details()).toHaveAttribute('open');
        expect(screen.getByText('DUMMY_LINK')).toBeVisible();
        expect(summary()).toHaveTextContent('less');
    });

    it('hides its content again, and reads "more", when the summary is clicked again', async () => {
        renderShowMore();
        await userEvent.click(summary());
        await userEvent.click(summary());
        expect(details()).not.toHaveAttribute('open');
        expect(screen.getByText('DUMMY_LINK')).not.toBeVisible();
        expect(summary()).toHaveTextContent('more');
    });

    it('hides its chevron icons from screen readers', async () => {
        renderShowMore();
        expect(screen.getByTestId('chevron-down')).toHaveAttribute('aria-hidden', 'true');
        await userEvent.click(summary());
        expect(screen.getByTestId('chevron-up')).toHaveAttribute('aria-hidden', 'true');
    });
});
