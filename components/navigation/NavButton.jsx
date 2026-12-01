import styles from "@/components/navigation/NavButton.module.scss";
export function NavButton({ children, onClick, Icon, ...props }) {
    return (
        <button className={styles.navButton} onClick={onClick} {...props}>
            {/* The label names the button; the icon only shows it. */}
            <Icon className={styles.icon} aria-hidden="true"/>
            <span className={styles.label}>{children}</span>
        </button>
    );
}
