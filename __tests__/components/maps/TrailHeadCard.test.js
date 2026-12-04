// ABOUTME: Tests TrailHeadCard, the trail details shown when a map marker is chosen (issue #134): a named section
// ABOUTME: with a proper table and a real Close button, which is the only thing in it that closes the card.

import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { userEvent } from '@testing-library/user-event';
import TrailHeadCard from '@/components/maps/TrailHeadCard';

jest.mock('/model/MapsDao', () => function MockMapsDao() {
    this.getTrail = () => [{
        title: 'Farther Afield', date: '12/31/1969', duration: '00:00:00', miles: 19.68, climbingFeet: 0,
    }];
});

function renderCard() {
    const hideTrailCard = jest.fn();
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<TrailHeadCard trail={{ fileName: 'big-bear-xc.gpx' }} hideTrailCard={hideTrailCard}/>);
    return { hideTrailCard, errors };
}

describe('TrailHeadCard', () => {
    afterEach(() => jest.restoreAllMocks());

    it('is a section named by the trail\'s title, which is its heading', () => {
        renderCard();
        expect(screen.getByRole('region', { name: 'Farther Afield' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Farther Afield' })).toBeInTheDocument();
    });

    it('closes from its Close button, with the keyboard too', async () => {
        const { hideTrailCard } = renderCard();
        const close = screen.getByRole('button', { name: 'Close Farther Afield' });
        close.focus();
        await userEvent.keyboard('{Enter}');
        expect(hideTrailCard).toHaveBeenCalledTimes(1);
    });

    it('does not close when anything else in it is clicked', async () => {
        const { hideTrailCard } = renderCard();
        await userEvent.click(screen.getByRole('heading', { name: 'Farther Afield' }));
        await userEvent.click(screen.getByRole('table'));
        expect(hideTrailCard).not.toHaveBeenCalled();
    });

    it('lists the details in a table with a <tbody> and row headers, so React has nothing to warn about', () => {
        const { errors } = renderCard();
        expect(screen.getByRole('table').querySelector(':scope > tbody')).not.toBeNull();
        expect(screen.getByRole('rowheader', { name: 'Distance (mi):' })).toBeInTheDocument();
        expect(errors).not.toHaveBeenCalled();
    });

    it('has no links that go nowhere, such as the old "« zoom" and "more »"', () => {
        renderCard();
        expect(document.querySelectorAll('a:not([href])')).toHaveLength(0);
        expect(screen.queryByText(/zoom|more/)).toBeNull();
    });
});
