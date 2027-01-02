// ABOUTME: The frame for a full-screen map page: the site's standard header, navigation and dialogs
// ABOUTME: (StandardLayout), with the map filling the window beneath the header.
import styles from './MapPageLayout.module.scss'
import StandardLayout from "@/components/templates/StandardLayout";

export default function MapPageLayout(props) {
    return (
        <StandardLayout content={<div className={styles.map}>{props.children}</div>}/>
    );
}
