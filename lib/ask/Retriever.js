// ABOUTME: Finds the blog passages relevant to a question: vector and full-text search fused by reciprocal rank.
// ABOUTME: Returns the best passages plus the (at most five) posts they come from.

const CANDIDATES = 20;
const MAX_POSTS = 5;
const MAX_PASSAGES = 8;
const RRF_K = 60;

const COLUMNS = `c.entry_id, c.chunk_index, c.content, e.title,
    to_char(e.date_posted, 'YYYY-MM-DD HH24:MI:SS.US') AS date_posted`;

/**
 * @returns {string|null} an OR-joined tsquery of the text's alphanumeric words, or null if it has none
 */
export function toTsQuery(text) {
    const words = String(text).toLowerCase().match(/[a-z0-9]+/g);
    return words ? words.join(' | ') : null;
}

/**
 * Reciprocal-rank fusion: each item scores the sum of 1 / (k + rank) over the lists it appears in.
 *
 * @param lists {Array<Array<{entryId: number, chunkIndex: number}>>} each best first
 * @returns {Array<{entryId: number, chunkIndex: number, score: number}>} best first
 */
export function fuseRanks(lists, k = 60) {
    const scores = new Map();
    for (const list of lists) {
        list.forEach((item, i) => {
            const key = `${item.entryId}:${item.chunkIndex}`;
            const entry = scores.get(key) ?? { entryId: item.entryId, chunkIndex: item.chunkIndex, score: 0 };
            entry.score += 1 / (k + i + 1);
            scores.set(key, entry);
        });
    }
    return [...scores.values()].sort((a, b) => b.score - a.score);
}

function toCandidate(row) {
    return {
        entryId: Number(row.entry_id),
        chunkIndex: Number(row.chunk_index),
        content: row.content,
        title: row.title,
        datePosted: row.date_posted,
    };
}

export default class Retriever {
    #database;
    #embedder;

    /**
     * @param database {{query: Function}} Database-shaped: query(sql, params) => Promise<rows[]>
     * @param embedder {{embed: Function}}
     */
    constructor({ database, embedder }) {
        this.#database = database;
        this.#embedder = embedder;
    }

    async retrieve({ question, previousQuestion }) {
        const text = previousQuestion ? `${previousQuestion}\n${question}` : question;
        const { vectors, tokens } = await this.#embedder.embed([text]);
        const [vectorRows, textRows] = await Promise.all([
            this.#database.query(
                `SELECT ${COLUMNS}
                 FROM post_chunks c JOIN blog_entries e ON e.entry_id = c.entry_id
                 ORDER BY c.embedding <=> $1::VECTOR
                 LIMIT ${CANDIDATES}`,
                [`[${vectors[0].join(',')}]`]
            ),
            this.#textRows(question),
        ]);
        return { ...this.#rank([vectorRows, textRows]), embeddingTokens: tokens };
    }

    async retrieveTextOnly({ question }) {
        return { ...this.#rank([await this.#textRows(question)]), embeddingTokens: 0 };
    }

    async #textRows(question) {
        const tsQuery = toTsQuery(question);
        if (tsQuery === null) {
            return [];
        }
        try {
            return await this.#database.query(
                `SELECT ${COLUMNS}
                 FROM post_chunks c JOIN blog_entries e ON e.entry_id = c.entry_id
                 WHERE c.search_text @@ to_tsquery('english', $1)
                 ORDER BY ts_rank(c.search_text, to_tsquery('english', $1)) DESC
                 LIMIT ${CANDIDATES}`,
                [tsQuery]
            );
        } catch (error) {
            // Full-text is a bonus signal (e.g. an all-stopword query errors); never fail retrieval over it.
            console.error('ask: full-text query failed', error);
            return [];
        }
    }

    #rank(rowLists) {
        const lists = rowLists.map(rows => rows.map(toCandidate));
        const chunks = new Map();
        for (const chunk of lists.flat()) {
            chunks.set(`${chunk.entryId}:${chunk.chunkIndex}`, chunk);
        }
        const fused = fuseRanks(lists, RRF_K);

        const postScores = new Map();
        for (const { entryId, score } of fused) {
            postScores.set(entryId, (postScores.get(entryId) ?? 0) + score);
        }
        const topPosts = [...postScores.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, MAX_POSTS)
            .map(([entryId]) => entryId);
        const kept = new Set(topPosts);

        const passages = [];
        const posts = new Map();
        for (const { entryId, chunkIndex } of fused) {
            if (!kept.has(entryId)) continue;
            const chunk = chunks.get(`${entryId}:${chunkIndex}`);
            posts.set(entryId, { entryId, title: chunk.title, datePosted: chunk.datePosted });
            if (passages.length < MAX_PASSAGES) {
                passages.push({ entryId, title: chunk.title, datePosted: chunk.datePosted, content: chunk.content });
            }
        }
        return {
            passages,
            posts: topPosts.map(id => posts.get(id)),
        };
    }
}
