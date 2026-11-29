const config = require('../siteconfig.json')
import { formatString } from '@/lib/util/StringFormatter'

export default class SiteConfig {

    /**
     * There's some "magic" going on here. The Next.js build process
     * replaces "process.env.NEXT_PUBLIC_..." with values from
     * .env.production or .env.development depending on where it's
     * building. It does this textually, so they have to be the full
     * reference as below.
     *
     * @type {{NEXT_PUBLIC_API_ROOT: string}}
     */
    #processEnv = {
        NEXT_PUBLIC_API_ROOT: process.env.NEXT_PUBLIC_API_ROOT,
        NEXT_PUBLIC_ANALYTICS_ENABLED: process.env.NEXT_PUBLIC_ANALYTICS_ENABLED,
        NEXT_PUBLIC_HONEYCOMB_API_KEY: process.env.NEXT_PUBLIC_HONEYCOMB_API_KEY,
        NEXT_PUBLIC_AMPLITUDE_API_KEY: process.env.NEXT_PUBLIC_AMPLITUDE_API_KEY,
        NEXT_PUBLIC_LAUNCHDARKLY_CLIENT_SIDE_ID: process.env.NEXT_PUBLIC_LAUNCHDARKLY_CLIENT_SIDE_ID,
        GITHUB_AUTH_TOKEN: process.env.GITHUB_AUTH_TOKEN,
        GITHUB_USERNAME: process.env.GITHUB_USERNAME,
        SPOTIFY_CLIENT_ID: process.env.SPOTIFY_CLIENT_ID,
        SPOTIFY_CLIENT_SECRET: process.env.SPOTIFY_CLIENT_SECRET,
        SPOTIFY_REFRESH_TOKEN: process.env.SPOTIFY_REFRESH_TOKEN,
        GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
        BUNNY_STORAGE_HOST: process.env.BUNNY_STORAGE_HOST,
        BUNNY_STORAGE_ZONE: process.env.BUNNY_STORAGE_ZONE,
        BUNNY_STORAGE_ACCESS_KEY: process.env.BUNNY_STORAGE_ACCESS_KEY,
        LAUNCHDARKLY_SDK_KEY: process.env.LAUNCHDARKLY_SDK_KEY,
        ASK_MONTHLY_BUDGET_USD: process.env.ASK_MONTHLY_BUDGET_USD,
        ASK_VISITOR_SALT: process.env.ASK_VISITOR_SALT,
        OPENAI_API_KEY: process.env.OPENAI_API_KEY
    }

    #getConfigValue(name, obj = config) {
        return name.split('.').reduce((acc, n) => {
            return acc[n];
        }, obj);
    }

    getValue(name, values) {
        let property = this.#getConfigValue(name);
        if (typeof property === 'string') {
            let value = formatString(property, { ...this.#processEnv, ...values });
            return value;
        } else {
            return property;
        }
    }

    getEndpoint(name, values) {
        const rootTemplate = this.#getConfigValue('api.root');
        const pathTemplate = this.#getConfigValue(name, config.api.endpoints);
        const url = formatString(`${rootTemplate}${pathTemplate}`, { ...this.#processEnv, ...values });
        return url;
    }
}
