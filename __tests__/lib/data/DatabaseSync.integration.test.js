/**
 * ABOUTME: Integration tests that run a real sync between two databases in the local container.
 * ABOUTME: Requires the development database to be running; start it with `npm run devdb:start`.
 *
 * The environment pragma has to sit in this file's first docblock, so the ABOUTME
 * lines live here with it rather than in line comments above.
 *
 * @jest-environment node
 */

import { Pool } from 'pg';
import DatabaseSync from '@/lib/data/DatabaseSync';

const ADMIN_URL = 'postgresql://root@localhost:26257/defaultdb?sslmode=disable';
const SOURCE_URL = 'postgresql://root@localhost:26257/sync_source?sslmode=disable';
const TARGET_URL = 'postgresql://root@localhost:26257/sync_target?sslmode=disable';

// Creating databases and copying between them runs well past Jest's five second default.
jest.setTimeout(60000);

async function withPool(connectionString, run) {
    const pool = new Pool({ connectionString });
    try {
        return await run(pool);
    } finally {
        await pool.end();
    }
}

beforeEach(async () => {
    await withPool(ADMIN_URL, async pool => {
        await pool.query('DROP DATABASE IF EXISTS sync_source CASCADE');
        await pool.query('DROP DATABASE IF EXISTS sync_target CASCADE');
        await pool.query('CREATE DATABASE sync_source');
        await pool.query('CREATE DATABASE sync_target');
    });

    await withPool(SOURCE_URL, async pool => {
        await pool.query('CREATE TABLE author (id INT8 PRIMARY KEY, name STRING)');
        await pool.query('CREATE TABLE entry (id INT8 PRIMARY KEY, author_id INT8 REFERENCES author(id), body STRING)');
        await pool.query(`INSERT INTO author (id, name) VALUES (1, 'chris'), (2, 'someone else')`);
        await pool.query(`INSERT INTO entry (id, author_id, body) VALUES (10, 1, 'first'), (11, 2, 'second')`);
    });
});

afterAll(async () => {
    await withPool(ADMIN_URL, async pool => {
        await pool.query('DROP DATABASE IF EXISTS sync_source CASCADE');
        await pool.query('DROP DATABASE IF EXISTS sync_target CASCADE');
    });
});

describe('run', () => {
    it('copies every row across', async () => {
        await new DatabaseSync({ sourceUrl: SOURCE_URL, targetUrl: TARGET_URL }).run();

        const rows = await withPool(TARGET_URL, pool =>
            pool.query('SELECT id, name FROM author ORDER BY id').then(r => r.rows));

        expect(rows).toEqual([
            { id: '1', name: 'chris' },
            { id: '2', name: 'someone else' },
        ]);
    });

    it('reproduces foreign keys, so the copy rejects what production would reject', async () => {
        await new DatabaseSync({ sourceUrl: SOURCE_URL, targetUrl: TARGET_URL }).run();

        await expect(withPool(TARGET_URL, pool =>
            pool.query('INSERT INTO entry (id, author_id, body) VALUES (99, 404, $1)', ['orphan'])))
            .rejects.toThrow(/foreign key/i);
    });

    it('removes tables the target had but the source does not', async () => {
        await withPool(TARGET_URL, pool => pool.query('CREATE TABLE stale (id INT8 PRIMARY KEY)'));

        await new DatabaseSync({ sourceUrl: SOURCE_URL, targetUrl: TARGET_URL }).run();

        const tables = await withPool(TARGET_URL, pool =>
            pool.query(`SELECT table_name FROM information_schema.tables
                        WHERE table_schema = 'public' ORDER BY table_name`).then(r => r.rows));

        expect(tables.map(t => t.table_name)).toEqual(['author', 'entry']);
    });

    it('reports what it copied, so a run can be eyeballed', async () => {
        const report = await new DatabaseSync({ sourceUrl: SOURCE_URL, targetUrl: TARGET_URL }).run();

        expect(report).toEqual([
            { table: 'author', rows: 2 },
            { table: 'entry', rows: 2 },
        ]);
    });

    it('can run twice without doubling the data', async () => {
        const sync = () => new DatabaseSync({ sourceUrl: SOURCE_URL, targetUrl: TARGET_URL }).run();

        await sync();
        await sync();

        // count() comes back as a string, because the driver keeps 64-bit integers
        // out of JavaScript's number range by handing them over as text.
        const count = await withPool(TARGET_URL, pool =>
            pool.query('SELECT count(*) AS n FROM author').then(r => Number(r.rows[0].n)));

        expect(count).toBe(2);
    });

    it('refuses to write to a database that is not local', async () => {
        const remote = 'postgresql://root@db.example.com:26257/defaultdb';

        await expect(new DatabaseSync({ sourceUrl: SOURCE_URL, targetUrl: remote }).run())
            .rejects.toThrow('refusing to overwrite a database that is not local');
    });
});
