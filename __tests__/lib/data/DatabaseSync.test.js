/**
 * ABOUTME: Unit tests for DatabaseSync's target guard and statement building.
 * ABOUTME: These run without a database; the copy itself is covered by DatabaseSync.integration.test.js.
 *
 * The environment pragma has to sit in this file's first docblock, so the ABOUTME
 * lines live here with it rather than in line comments above.
 *
 * @jest-environment node
 */

import DatabaseSync from '@/lib/data/DatabaseSync';

describe('assertLocalTarget', () => {
    it('rejects a target that is not on this machine', () => {
        const remote = 'postgresql://root@posh-buffalo-33545.j77.aws-us-west-2.cockroachlabs.cloud:26257/defaultdb';

        expect(() => DatabaseSync.assertLocalTarget(remote))
            .toThrow('refusing to overwrite a database that is not local');
    });

    it('names the offending host so the mistake is obvious', () => {
        const remote = 'postgresql://root@posh-buffalo-33545.j77.aws-us-west-2.cockroachlabs.cloud:26257/defaultdb';

        expect(() => DatabaseSync.assertLocalTarget(remote))
            .toThrow('posh-buffalo-33545.j77.aws-us-west-2.cockroachlabs.cloud');
    });

    it('accepts localhost', () => {
        expect(() => DatabaseSync.assertLocalTarget('postgresql://root@localhost:26257/defaultdb'))
            .not.toThrow();
    });

    it('accepts the loopback address', () => {
        expect(() => DatabaseSync.assertLocalTarget('postgresql://root@127.0.0.1:26257/defaultdb'))
            .not.toThrow();
    });
});

describe('buildInsert', () => {
    it('numbers the placeholders across every row', () => {
        const rows = [
            { id: 1, title: 'first' },
            { id: 2, title: 'second' },
        ];

        const { sql } = DatabaseSync.buildInsert('blog_entries', ['id', 'title'], rows);

        expect(sql).toBe('INSERT INTO "blog_entries" ("id", "title") VALUES ($1, $2), ($3, $4)');
    });

    it('flattens the values in the order the placeholders expect', () => {
        const rows = [
            { id: 1, title: 'first' },
            { id: 2, title: 'second' },
        ];

        const { params } = DatabaseSync.buildInsert('blog_entries', ['id', 'title'], rows);

        expect(params).toEqual([1, 'first', 2, 'second']);
    });

    it('quotes identifiers so reserved words survive', () => {
        const { sql } = DatabaseSync.buildInsert('users', ['user'], [{ user: 'chris' }]);

        expect(sql).toBe('INSERT INTO "users" ("user") VALUES ($1)');
    });
});

/**
 * SHOW CREATE ALL TABLES hands back the table definitions first and the foreign keys
 * afterwards, so the two have to be applied on either side of the row copy. Otherwise
 * a child row would be rejected before its parent table had been filled.
 */
describe('partitionSchemaStatements', () => {
    const statements = [
        'CREATE TABLE public.parent (\n\tid INT8 NOT NULL\n);',
        'CREATE TABLE public.child (\n\tid INT8 NOT NULL\n);',
        'ALTER TABLE public.child ADD CONSTRAINT child_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.parent(id);',
        '-- Validate foreign key constraints. These can fail if there was unvalidated data',
        'ALTER TABLE public.child VALIDATE CONSTRAINT child_parent_id_fkey;',
    ];

    it('keeps the table definitions in the order they arrived', () => {
        const { tables } = DatabaseSync.partitionSchemaStatements(statements);

        expect(tables).toEqual([statements[0], statements[1]]);
    });

    it('holds the foreign keys back for after the copy', () => {
        const { constraints } = DatabaseSync.partitionSchemaStatements(statements);

        expect(constraints).toEqual([statements[2], statements[4]]);
    });

    it('drops comment lines, which are not executable', () => {
        const { tables, constraints } = DatabaseSync.partitionSchemaStatements(statements);

        expect([...tables, ...constraints].some(s => s.startsWith('--'))).toBe(false);
    });
});
