import React, { memo } from 'react';
import styles from './LinkTree.module.scss';
import { File, Rss } from 'lucide-react';
import { useAnalytics } from "@/components/analytics/AnalyticsProvider";
import { getDownloadLink } from "@/lib/util/Links";
import PageTitle from "@/components/PageTitle";

const links = [
    {
        title: 'LinkedIn',
        href: 'https://www.linkedin.com/in/chris-raser',
        event: 'link:linkedin',
    },
    {
        title: 'Threads',
        href: 'https://www.threads.net/@deathb4decaf',
        event: 'link:threads',
    },
    {
        title: 'Blog',
        href: 'https://raser.io',
        icon: Rss,
        text: 'RSS',
        event: 'link:blog',
    },
    {
        title: 'Resume',
        href: getDownloadLink('Christopher Raser.pdf'),
        icon: File,
        event: 'link:resume',
    }
];

function DomainLogo({ href }) {
    const domain = new URL(href).host;
    const src = `https://www.google.com/s2/favicons?sz=64&domain=${domain}`
    // Decorative: the link's text, beside it, names the site.
    return <img src={src} alt="" className={styles.logo}/>;
}

function LinkIcon({ link }) {
    const Icon = link.icon;
    return (
        <Icon className={styles.logo} aria-hidden="true"/>
    );
}


export default memo(function LinkTree() {
    const analytics = useAnalytics();
    const onClick = (event, link) => analytics.fire(link.event);

    return (
        <>
            <PageTitle name="Links"/>
            <main className={styles.linkTree}>
                <h1 className={styles.heading}>Links</h1>
                {links.map((link, index) => (
                    <a key={index} href={link.href} className={styles.roundrect} onClick={(e) => onClick(e, link)}>
                        {link.icon && <LinkIcon link={link}/>}
                        {!link.icon && <DomainLogo href={link.href}/>}
                        <span className={styles.linkTitle}>{link.title}</span>
                    </a>
                ))}
            </main>
        </>
    );
});
