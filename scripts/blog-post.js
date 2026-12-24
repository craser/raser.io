// ABOUTME: Command line entry point for `npm run blog-post`: scaffolds, publishes, deletes and pulls posts, and resizes photos.
// ABOUTME: Bundled into bin/blog-post.mjs by `npm run build:publish`; holds wiring only, the logic is in lib/publish.

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import OpenAI from 'openai';
import pg from 'pg';
import Embedder from '@/lib/ask/Embedder';
import Indexer from '@/lib/ask/Indexer';
import PostIndex from '@/lib/ask/PostIndex';
import CdnStore from '@/lib/publish/CdnStore';
import Deleter from '@/lib/publish/Deleter';
import { isYes, ledgerCutoff, parseArgs, relaunchCommand, resolvePostDir, relaunchDecision, RELAUNCH_MARKER, USAGE } from '@/lib/publish/cli';
import { createPostScaffold } from '@/lib/publish/PostScaffold';
import PostReader from '@/lib/publish/PostReader';
import PostWriter from '@/lib/publish/PostWriter';
import PublishError from '@/lib/publish/PublishError';
import ResizedBackfill from '@/lib/publish/ResizedBackfill';
import Publisher from '@/lib/publish/Publisher';
import Puller from '@/lib/publish/Puller';
import ResizedCopyStore from '@/lib/publish/ResizedCopyStore';
import { folderNameFor } from '@/lib/publish/pulledFolder';

// After bundling this is bin/blog-post.mjs, the file to re-run under op run. bin/ and scripts/
// sit at the same depth, so the repo root is one level up either way.
const SCRIPT_PATH = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(SCRIPT_PATH), '..');
const ENV_FILE = path.join(REPO_ROOT, 'scripts', 'publish', 'publish.env');
const POSTS_ROOT = path.join(REPO_ROOT, 'posts');

async function confirm(question) {
    const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
        return isYes(await prompt.question(`${question} [y/N] `));
    } finally {
        prompt.close();
    }
}

function relaunch(argv) {
    const { command, args } = relaunchCommand({
        envFile: ENV_FILE,
        nodePath: process.execPath,
        execArgv: process.execArgv,
        scriptPath: SCRIPT_PATH,
        argv
    });
    const result = spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, [RELAUNCH_MARKER]: '1' } });
    if (result.error?.code === 'ENOENT') {
        console.error('The 1Password CLI ("op") is not installed: https://developer.1password.com/docs/cli/get-started/');
        return 1;
    }
    return result.status ?? 1;
}

/**
 * Builds the CDN client, resized-copy store and database writer from the PUBLISH_* variables, runs work with them,
 * and closes the database pool afterwards.
 */
async function withServices(work) {
    const pool = new pg.Pool({ connectionString: process.env.PUBLISH_DATABASE_URL });
    const log = line => console.log(line);
    const postIndex = new PostIndex({ pool });
    const embedder = new Embedder({ openai: new OpenAI({ apiKey: process.env.PUBLISH_OPENAI_API_KEY }) });
    const cdn = new CdnStore({
        host: process.env.PUBLISH_BUNNY_STORAGE_HOST,
        zone: process.env.PUBLISH_BUNNY_STORAGE_ZONE,
        accessKey: process.env.PUBLISH_BUNNY_ACCESS_KEY
    });
    try {
        return await work({
            indexer: new Indexer({ postIndex, embedder, log }),
            postIndex,
            cdn,
            resizedCopies: new ResizedCopyStore({ cdn }),
            writer: new PostWriter({ pool }),
            confirm,
            log
        });
    } finally {
        await pool.end();
    }
}

async function publish({ dir, dryRun, force, yes }) {
    return withServices(async (services) => {
        const result = await new Publisher(services).publish(resolvePostDir(dir, process.env, process.cwd()), { dryRun, force, yes });
        if (result.status === 'published') {
            console.log(`Published entry ${result.entryId}. It can take up to an hour to appear on raser.io.`);
            try {
                await services.indexer.sync({ entryId: result.entryId });
                await services.postIndex.pruneLedger(ledgerCutoff());
            } catch (error) {
                console.log(`Published, but indexing failed (${error?.message ?? error}). Run npm run blog-index to retry.`);
            }
        } else if (result.status === 'cancelled') {
            console.log('Cancelled; nothing changed.');
        } else {
            console.log('Dry run; nothing changed.');
        }
        return 0;
    });
}

async function deletePost({ target, dryRun, yes, purgeFiles }) {
    const resolved = target.dir ? { dir: resolvePostDir(target.dir, process.env, process.cwd()) } : target;
    return withServices(async (services) => {
        const result = await new Deleter(services).delete(resolved, { dryRun, yes, purgeFiles });
        if (result.status === 'deleted') {
            console.log(`Deleted entry ${result.entryId}. It can take up to an hour to disappear from raser.io.`);
        } else if (result.status === 'cancelled') {
            console.log('Cancelled; nothing changed.');
        } else {
            console.log('Dry run; nothing changed.');
        }
        return 0;
    });
}

/**
 * Rebuilds a post folder from the published post. Only reads the database; the post's files come from the public CDN.
 */
async function pullPost({ entryId, to }) {
    const pool = new pg.Pool({ connectionString: process.env.PUBLISH_DATABASE_URL });
    try {
        const reader = new PostReader({ pool });
        let dir;
        if (to) {
            dir = resolvePostDir(to, process.env, process.cwd());
        } else {
            const post = await reader.getPost(entryId);
            if (!post) {
                throw new PublishError(`There is no entry ${entryId}.`);
            }
            dir = path.join(POSTS_ROOT, folderNameFor(post));
        }
        const result = await new Puller({ reader, log: line => console.log(line) }).pull(entryId, dir);
        const shown = path.relative(process.cwd(), result.dir);
        console.log(`Pulled entry ${entryId} into ${shown.startsWith('..') ? result.dir : shown}/`);
        printList('Warnings:', result.warnings);
        printList('A publish would refuse this folder until these are fixed:', result.problems);
        printList('Republishing it as it is would change:', result.differences);
        if (result.problems.length === 0 && result.differences.length === 0) {
            console.log('Republishing it unchanged would leave the post as it is.');
        }
        return 0;
    } finally {
        await pool.end();
    }
}

function printList(heading, lines) {
    if (lines.length > 0) {
        console.log([heading, ...lines.map(line => `  - ${line}`)].join('\n'));
    }
}

async function reindex({ entryId }) {
    return withServices(async ({ indexer, postIndex }) => {
        const { checked, reindexed, embeddingTokens } = await indexer.sync({ entryId: entryId ?? undefined });
        const pruned = await postIndex.pruneLedger(ledgerCutoff());
        console.log(`Checked ${checked} posts, reindexed ${reindexed} (${embeddingTokens} embedding tokens); pruned ${pruned} old ledger rows.`);
        return 0;
    });
}

async function resizeImages({ dryRun }) {
    return withServices(async (services) => {
        const { missing, made, failures } = await new ResizedBackfill(services).run({ dryRun });
        console.log(dryRun ? `${missing} photos need copies; nothing changed.` : `Made copies of ${made} photos.`);
        printList('Could not make copies of these (run the command again to retry):', failures);
        return failures.length > 0 ? 1 : 0;
    });
}

async function main(argv) {
    const args = parseArgs(argv);
    if (args.command === 'usage') {
        if (args.error) {
            console.error(args.error);
        }
        console.error(USAGE);
        return args.error ? 2 : 0;
    }
    if (args.command === 'gen') {
        const dir = createPostScaffold(POSTS_ROOT, args.name);
        console.log(`Created ${path.relative(process.cwd(), dir)}/`);
        return 0;
    }
    const decision = relaunchDecision(process.env);
    if (decision.action === 'relaunch') {
        return relaunch(argv);
    }
    if (decision.action === 'fail') {
        console.error(`1Password did not supply ${decision.missing.join(', ')}. Check ${path.relative(process.cwd(), ENV_FILE)} against the 1Password item.`);
        return 1;
    }
    if (args.command === 'reindex') {
        return reindex(args);
    }
    if (args.command === 'pull') {
        return pullPost(args);
    }
    if (args.command === 'resize-images') {
        return resizeImages(args);
    }
    return args.command === 'delete' ? deletePost(args) : publish(args);
}

main(process.argv.slice(2))
    .then((code) => {
        process.exitCode = code;
    })
    .catch((error) => {
        if (error instanceof PublishError) {
            console.error(error.message);
            for (const detail of error.details) {
                console.error(`  - ${detail}`);
            }
        } else {
            console.error(error.stack ?? error);
        }
        process.exitCode = 1;
    });
