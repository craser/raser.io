/**
 * ABOUTME: Tests for the blog-post command line helpers: arguments, the op run relaunch, yes/no answers.
 * ABOUTME: Pure functions; the entry script that uses them only wires them together.
 *
 * @jest-environment node
 */

import path from 'node:path';
import { parseArgs, resolvePostDir, relaunchDecision, relaunchCommand, isYes, ledgerCutoff, LEDGER_RETENTION_MS, REQUIRED_ENV, RELAUNCH_MARKER, USAGE } from '@/lib/publish/cli';

describe('parseArgs', () => {
    test('--gen takes a folder name', () => {
        expect(parseArgs(['--gen', 'my-trip'])).toEqual({ command: 'gen', name: 'my-trip' });
    });

    test('a folder alone publishes with every flag off', () => {
        expect(parseArgs(['posts/my-trip'])).toEqual({ command: 'publish', dir: 'posts/my-trip', dryRun: false, force: false, yes: false });
    });

    test('flags may come before or after the folder', () => {
        expect(parseArgs(['--dry-run', 'posts/x', '--force', '--yes'])).toEqual({ command: 'publish', dir: 'posts/x', dryRun: true, force: true, yes: true });
    });

    test('a folder named like an Object.prototype member is a folder, not a flag', () => {
        expect(parseArgs(['constructor'])).toEqual({ command: 'publish', dir: 'constructor', dryRun: false, force: false, yes: false });
    });

    test('--help asks for usage without an error', () => {
        expect(parseArgs(['--help'])).toEqual({ command: 'usage' });
    });

    test.each([
        [[]],
        [['posts/a', 'posts/b']],
        [['--gen']],
        [['--gen', '--dry-run']],
        [['--gen', 'x', 'posts/y']],
        [['--gen', 'x', '--force']],
        [['--bogus', 'posts/x']]
    ])('%p is a usage error', (argv) => {
        const result = parseArgs(argv);

        expect(result.command).toBe('usage');
        expect(result.error).toEqual(expect.any(String));
    });

    test('an unknown option is named in the error', () => {
        expect(parseArgs(['--bogus', 'posts/x']).error).toContain('--bogus');
    });
});

describe('parseArgs --delete', () => {
    test('an all-digit target is an entry ID', () => {
        expect(parseArgs(['--delete', '3421'])).toEqual({
            command: 'delete', target: { entryId: 3421 }, dryRun: false, yes: false, purgeFiles: false
        });
    });

    test('any other target is a post folder', () => {
        expect(parseArgs(['--delete', 'posts/my-trip'])).toEqual({
            command: 'delete', target: { dir: 'posts/my-trip' }, dryRun: false, yes: false, purgeFiles: false
        });
    });

    test('takes --dry-run, --yes and --purge-files in any order', () => {
        expect(parseArgs(['--purge-files', '--delete', '3421', '--yes', '--dry-run'])).toEqual({
            command: 'delete', target: { entryId: 3421 }, dryRun: true, yes: true, purgeFiles: true
        });
    });

    test.each([
        [['--delete']],
        [['--delete', '--yes']],
        [['--delete', '3421', 'posts/x']],
        [['--delete', '3421', '--force']],
        [['--delete', '3421', '--gen', 'x']],
        [['--purge-files', 'posts/x']]
    ])('%p is a usage error', (argv) => {
        const result = parseArgs(argv);

        expect(result.command).toBe('usage');
        expect(result.error).toEqual(expect.any(String));
    });
});

describe('parseArgs --reindex', () => {
    test('--reindex alone reindexes everything', () => {
        expect(parseArgs(['--reindex'])).toEqual({ command: 'reindex', entryId: null });
    });

    test('--entry narrows the reindex to one entry', () => {
        expect(parseArgs(['--reindex', '--entry', '3087'])).toEqual({ command: 'reindex', entryId: 3087 });
    });

    test.each([
        [['--entry', '3087']],
        [['--reindex', '--entry']],
        [['--reindex', '--entry', 'abc']],
        [['--reindex', '--entry', '--yes']],
        [['--reindex', 'posts/x']],
        [['--reindex', '--gen', 'x']]
    ])('%p is a usage error', (argv) => {
        const result = parseArgs(argv);

        expect(result.command).toBe('usage');
        expect(result.error).toEqual(expect.any(String));
    });
});

describe('parseArgs --pull', () => {
    test('--pull names the entry to rebuild a folder for', () => {
        expect(parseArgs(['--pull', '3422'])).toEqual({ command: 'pull', entryId: 3422, to: null });
    });

    test('--to chooses the folder', () => {
        expect(parseArgs(['--pull', '3422', '--to', 'posts/portfolio'])).toEqual({ command: 'pull', entryId: 3422, to: 'posts/portfolio' });
    });

    test.each([
        [['--pull']],
        [['--pull', 'abc']],
        [['--pull', 'posts/x']],
        [['--pull', '3422', '--to']],
        [['--to', 'posts/x']],
        [['--pull', '3422', 'posts/x']],
        [['--pull', '3422', '--yes']],
        [['--pull', '3422', '--gen', 'x']],
        [['--pull', '3422', '--reindex']]
    ])('%p is a usage error', (argv) => {
        const result = parseArgs(argv);

        expect(result.command).toBe('usage');
        expect(result.error).toEqual(expect.any(String));
    });
});

describe('parseArgs --resize-images', () => {
    test('--resize-images alone makes the copies', () => {
        expect(parseArgs(['--resize-images'])).toEqual({ command: 'resize-images', dryRun: false });
    });

    test('takes --dry-run', () => {
        expect(parseArgs(['--resize-images', '--dry-run'])).toEqual({ command: 'resize-images', dryRun: true });
    });

    test.each([
        [['--resize-images', 'posts/x']],
        [['--resize-images', '--gen', 'x']],
        [['--resize-images', '--delete', '3421']],
        [['--resize-images', '--pull', '3422']],
        [['--resize-images', '--reindex']],
        [['--resize-images', '--force']],
        [['--resize-images', '--yes']],
        [['--resize-images', '--purge-files']]
    ])('%p is a usage error', (argv) => {
        const result = parseArgs(argv);

        expect(result.command).toBe('usage');
        expect(result.error).toEqual(expect.any(String));
    });
});

describe('REQUIRED_ENV and USAGE', () => {
    test('usage mentions --resize-images', () => {
        expect(USAGE).toContain('--resize-images');
    });

    test('usage mentions --pull', () => {
        expect(USAGE).toContain('--pull <entry-id>');
    });

    test('the OpenAI key is required', () => {
        expect(REQUIRED_ENV).toContain('PUBLISH_OPENAI_API_KEY');
    });

    test('usage mentions --reindex', () => {
        expect(USAGE).toContain('--reindex');
    });
});

describe('resolvePostDir', () => {
    test('resolves against INIT_CWD, the directory npm was run from', () => {
        expect(resolvePostDir('.', { INIT_CWD: '/work/posts/my-trip' }, '/repo')).toBe(path.resolve('/work/posts/my-trip'));
    });

    test('resolves against the current directory without INIT_CWD', () => {
        expect(resolvePostDir('posts/x', {}, '/repo')).toBe(path.resolve('/repo/posts/x'));
    });

    test('leaves an absolute folder unchanged', () => {
        expect(resolvePostDir('/abs/post', { INIT_CWD: '/work' }, '/repo')).toBe(path.resolve('/abs/post'));
    });
});

describe('relaunchDecision', () => {
    const complete = Object.fromEntries(REQUIRED_ENV.map(name => [name, 'value']));

    test('runs when every variable is set', () => {
        expect(relaunchDecision(complete)).toEqual({ action: 'run' });
    });

    test('relaunches under op run when variables are missing', () => {
        expect(relaunchDecision({})).toEqual({ action: 'relaunch' });
    });

    test('treats an empty value as missing', () => {
        expect(relaunchDecision({ ...complete, PUBLISH_BUNNY_ACCESS_KEY: '' })).toEqual({ action: 'relaunch' });
    });

    test('fails instead of relaunching twice, naming what op run did not supply', () => {
        const env = { ...complete, PUBLISH_DATABASE_URL: '', [RELAUNCH_MARKER]: '1' };

        expect(relaunchDecision(env)).toEqual({ action: 'fail', missing: ['PUBLISH_DATABASE_URL'] });
    });
});

describe('relaunchCommand', () => {
    test('re-runs this script with the same node flags and arguments under op run', () => {
        expect(relaunchCommand({
            envFile: '/repo/scripts/publish/publish.env',
            nodePath: '/usr/local/bin/node',
            execArgv: ['--enable-source-maps'],
            scriptPath: '/repo/bin/blog-post.mjs',
            argv: ['posts/x', '--dry-run']
        })).toEqual({
            command: 'op',
            args: [
                'run', '--env-file=/repo/scripts/publish/publish.env', '--',
                '/usr/local/bin/node', '--enable-source-maps',
                '/repo/bin/blog-post.mjs', 'posts/x', '--dry-run'
            ]
        });
    });
});

describe('isYes', () => {
    test.each(['y', 'Y', 'yes', 'YES', ' yes '])('%p is yes', (answer) => {
        expect(isYes(answer)).toBe(true);
    });

    test.each(['', 'n', 'no', 'yep', 'y es'])('%p is not yes', (answer) => {
        expect(isYes(answer)).toBe(false);
    });
});

describe('ledgerCutoff', () => {
    test('is 90 days before now', () => {
        expect(LEDGER_RETENTION_MS).toBe(90 * 24 * 60 * 60 * 1000);
        expect(ledgerCutoff(new Date('2026-11-28T00:00:00Z')).toISOString()).toBe('2026-08-30T00:00:00.000Z');
    });
});
