import standardStyles from "@/components/templates/StandardLayout.module.scss";
import SearchButton from "@/components/search/SearchButton";
import AskButton from "@/components/ask/AskButton";
import FeatureEnabled from "@/components/flags/FeatureEnabled";
import { ASK_CLIENT_FLAG } from "@/lib/ask/config";
import HighContrastToggle from "@/components/theme/HighContrastToggle";

export default function SiteNavigationHeader({ styles = standardStyles }) {
    return (
        <div data-testid="site-nav" className={styles.sitenav}>
            <FeatureEnabled feature="navSearch">
                <div className={styles.navitem}>
                    {/* I'm really annoyed with myself for blending the components like this. */}
                    <SearchButton className={styles.searchButton}/>
                </div>
            </FeatureEnabled>
            <FeatureEnabled feature={ASK_CLIENT_FLAG}>
                <div className={styles.navitem}>
                    <AskButton/>
                </div>
            </FeatureEnabled>
            <div className={styles.navitem}>
                <HighContrastToggle/>
            </div>
        </div>
    );
}
