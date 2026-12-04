// ABOUTME: Reads .env.local into process.env for code that runs outside the Next.js runtime.
// ABOUTME: Next.js loads that file itself, but tests and the devdb:pull script do not go through it.

import fs from 'fs';
import path from 'path';

/**
 * Reads .env.local and copies any variable that isn't already set into process.env.
 * Quietly does nothing when the file is absent, so CI can supply the variables directly.
 */
export function loadDatabaseEnv() {
    const envPath = path.join(process.cwd(), '.env.local');
    if (!fs.existsSync(envPath)) {
        return;
    }
    fs.readFileSync(envPath, 'utf-8')
        .split('\n')
        .map(line => line.trim())
        .filter(line => line && !line.startsWith('#'))
        .forEach(line => {
            const separator = line.indexOf('=');
            if (separator < 1) {
                return;
            }
            const name = line.slice(0, separator).trim();
            const value = line.slice(separator + 1).trim().replace(/^["']|["']$/g, '');
            if (!(name in process.env)) {
                process.env[name] = value;
            }
        });
}
