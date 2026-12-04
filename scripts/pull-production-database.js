// ABOUTME: Command line entry point for `npm run devdb:pull`.
// ABOUTME: Overwrites the local development database with a copy of production.

import { loadDatabaseEnv } from '../lib/data/loadDatabaseEnv.js';
import DatabaseSync from '../lib/data/DatabaseSync.js';

loadDatabaseEnv();

/**
 * Reads a connection string from the environment, explaining what to do when it's absent.
 */
function required(name, hint) {
    const value = process.env[name];
    if (!value) {
        throw new Error(`${name} is not set. ${hint}`);
    }
    return value;
}

async function main() {
    const sourceUrl = required(
        'PROD_DATABASE_URL',
        'Add the production connection string to .env.local.'
    );
    const targetUrl = required(
        'DATABASE_URL',
        'Add the local connection string to .env.local, and start the database with `npm run devdb:start`.'
    );

    console.log(`Copying ${new URL(sourceUrl).hostname} into ${new URL(targetUrl).hostname}.`);
    console.log('Everything currently in the local database will be replaced.\n');

    const report = await new DatabaseSync({
        sourceUrl,
        targetUrl,
        onProgress: line => console.log(`  ${line}`),
    }).run();

    const total = report.reduce((sum, { rows }) => sum + rows, 0);
    console.log(`\nCopied ${total} rows across ${report.length} tables.`);
}

main().catch(error => {
    console.error(`devdb:pull failed: ${error.message}`);
    process.exit(1);
});
