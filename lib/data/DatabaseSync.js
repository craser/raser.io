// ABOUTME: Copies every table from one database to another, schema and rows alike.
// ABOUTME: Used to overwrite the local development database with production data.

import { Pool } from 'pg';

/**
 * Hosts that count as "this machine". Overwriting anything else is refused outright,
 * because the sync drops every table in the target before it writes.
 */
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];

/**
 * Rows per INSERT. Large enough that the round trips don't dominate, small enough
 * to stay well inside the limit on placeholders in a single statement.
 */
const BATCH_SIZE = 500;

export default class DatabaseSync {
    #sourceUrl;
    #targetUrl;
    #onProgress;

    /**
     * @param sourceUrl {string} database to read, left untouched
     * @param targetUrl {string} database to overwrite; must be on this machine
     * @param onProgress {function(string)} called with a line of progress per table
     */
    constructor({ sourceUrl, targetUrl, onProgress = () => {} }) {
        this.#sourceUrl = sourceUrl;
        this.#targetUrl = targetUrl;
        this.#onProgress = onProgress;
    }

    /**
     * Replaces the target's contents with the source's. The target's tables are dropped
     * first, so anything local that production doesn't have is lost.
     *
     * @returns {Promise<Array<{table: string, rows: number}>>} what was copied
     */
    async run() {
        DatabaseSync.assertLocalTarget(this.#targetUrl);

        const source = new Pool({ connectionString: this.#sourceUrl });
        const target = new Pool({ connectionString: this.#targetUrl });
        try {
            const schema = await source.query('SHOW CREATE ALL TABLES');
            const { tables, constraints } = DatabaseSync.partitionSchemaStatements(
                schema.rows.map(row => row.create_statement)
            );

            await dropAllTables(target);
            for (const statement of tables) {
                await target.query(statement);
            }

            const report = [];
            for (const table of await listTables(source)) {
                const rows = await copyTable(source, target, table);
                report.push({ table, rows });
                this.#onProgress(`${table}: ${rows} rows`);
            }

            for (const statement of constraints) {
                await target.query(statement);
            }

            return report;
        } finally {
            await Promise.all([source.end(), target.end()]);
        }
    }
    /**
     * Guards against pointing the sync at a database that isn't local.
     *
     * @param connectionString {string} the target the sync would overwrite
     * @throws {Error} when the target is anywhere but this machine
     */
    static assertLocalTarget(connectionString) {
        const { hostname } = new URL(connectionString);
        if (!LOCAL_HOSTS.includes(hostname)) {
            throw new Error(
                `refusing to overwrite a database that is not local: ${hostname}`
            );
        }
    }

    /**
     * Builds one multi-row INSERT. Values travel as parameters so the data is never
     * spliced into SQL text, which keeps quoting and binary columns the driver's problem.
     *
     * @param tableName {string}
     * @param columns {Array<string>} column order the placeholders follow
     * @param rows {Array<Object>} rows keyed by column name
     * @returns {{sql: string, params: Array}}
     */
    static buildInsert(tableName, columns, rows) {
        const params = [];
        const tuples = rows.map(row => {
            const placeholders = columns.map(column => {
                params.push(row[column]);
                return `$${params.length}`;
            });
            return `(${placeholders.join(', ')})`;
        });
        const columnList = columns.map(quoteIdentifier).join(', ');
        const sql = `INSERT INTO ${quoteIdentifier(tableName)} (${columnList}) VALUES ${tuples.join(', ')}`;
        return { sql, params };
    }

    /**
     * Splits a schema dump into the parts that run before the row copy and the parts
     * that run after it. Foreign keys arrive last and are held back, so that rows can
     * be loaded in any table order without tripping a constraint.
     *
     * @param statements {Array<string>} statements as SHOW CREATE ALL TABLES returned them
     * @returns {{tables: Array<string>, constraints: Array<string>}}
     */
    static partitionSchemaStatements(statements) {
        const executable = statements
            .map(statement => statement.trim())
            .filter(statement => statement && !statement.startsWith('--'));
        return {
            tables: executable.filter(statement => !statement.startsWith('ALTER TABLE')),
            constraints: executable.filter(statement => statement.startsWith('ALTER TABLE')),
        };
    }
}

/**
 * Wraps an identifier in double quotes, doubling any quote it already contains.
 */
function quoteIdentifier(name) {
    return `"${name.replace(/"/g, '""')}"`;
}

/**
 * Names of the ordinary tables in a database's public schema, alphabetically.
 */
async function listTables(pool) {
    const result = await pool.query(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
         ORDER BY table_name`
    );
    return result.rows.map(row => row.table_name);
}

/**
 * Empties the database so the incoming schema lands in a clean one. CASCADE clears the
 * foreign keys between the tables being dropped, which would otherwise fix their order.
 */
async function dropAllTables(pool) {
    for (const table of await listTables(pool)) {
        await pool.query(`DROP TABLE IF EXISTS ${quoteIdentifier(table)} CASCADE`);
    }
}

/**
 * Copies one table's rows in batches, and reports how many moved.
 */
async function copyTable(source, target, table) {
    const result = await source.query(`SELECT * FROM ${quoteIdentifier(table)}`);
    if (result.rows.length === 0) {
        return 0;
    }

    const columns = result.fields.map(field => field.name);
    for (let start = 0; start < result.rows.length; start += BATCH_SIZE) {
        const batch = result.rows.slice(start, start + BATCH_SIZE);
        const { sql, params } = DatabaseSync.buildInsert(table, columns, batch);
        await target.query(sql, params);
    }
    return result.rows.length;
}
