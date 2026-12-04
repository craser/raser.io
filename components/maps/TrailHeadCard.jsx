// ABOUTME: The details of one trail, shown beside the map when its marker is chosen: a section named by the trail's
// ABOUTME: title, with a table of the ride's figures and a Close button.
import { useId } from 'react';
import styles from './TrailHeadCard.module.scss';
import MapsDao from '/model/MapsDao';

const mapsDao = new MapsDao();

/**
 * Only the Close button closes the card, so reading or selecting what's in it doesn't (#134).
 */
export default function TrailHeadCard({ trail, hideTrailCard }) {
    let details = mapsDao.getTrail(); // TODO: make actual call
    let { title, date, duration, miles, climbingFeet } = details[0];
    const headingId = useId();

    return (
        <section className={styles.card} aria-labelledby={headingId}>
            <div className={styles.header}>
                <h2 id={headingId} className={styles.title}>{title}</h2>
                <button type="button" className={styles.close} onClick={hideTrailCard} aria-label={`Close ${title}`}>
                    Close
                </button>
            </div>
            <table>
                <tbody>
                    <tr>
                        <th scope="row">Date:</th>
                        <td>{date}</td>
                    </tr>
                    <tr>
                        <th scope="row">Duration:</th>
                        <td>{duration}</td>
                    </tr>
                    <tr>
                        <th scope="row">Distance (mi):</th>
                        <td>{miles}</td>
                    </tr>
                    <tr>
                        <th scope="row">Climbing (ft):</th>
                        <td>{climbingFeet}</td>
                    </tr>
                </tbody>
            </table>
        </section>
    );
}
