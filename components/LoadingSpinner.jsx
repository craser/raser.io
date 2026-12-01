import {ColorRing} from "react-loader-spinner";
import styles from './LoadingSpinner.module.css';

/**
 * A spinner shown while something loads. ColorRing draws an SVG with role="status" and aria-busy, so screen readers
 * hear it as a status named by ariaLabel: "Loading".
 */
export default function LoadingSpinner() {
    return (
        <div className={styles.spinner}>
            <ColorRing
                visible={true}
                height="80"
                width="80"
                ariaLabel="Loading"
                wrapperStyle={{}}
                wrapperClass="blocks-wrapper"
                colors={['#e15b64', '#f47e60', '#f8b26a', '#abbd81', '#849b87']}
            />
        </div>
    );
}
