-- ABOUTME: Creates the tables behind "Ask the Archive": embedded post passages and the spend/rate-limit ledger.
-- ABOUTME: Run by hand in the CockroachDB Cloud SQL shell; the grants for blog_publisher are in the publisher-role script.

CREATE TABLE IF NOT EXISTS post_chunks (
    entry_id INT4 NOT NULL REFERENCES blog_entries(entry_id) ON DELETE CASCADE,
    chunk_index INT4 NOT NULL,
    content STRING NOT NULL,
    content_hash STRING NOT NULL,
    embedding VECTOR(1536) NOT NULL,
    search_text TSVECTOR NOT NULL,
    PRIMARY KEY (entry_id, chunk_index),
    INVERTED INDEX (search_text)
);

CREATE TABLE IF NOT EXISTS ask_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    environment STRING NOT NULL,
    visitor_hash STRING NOT NULL,
    outcome STRING NOT NULL,
    input_tokens INT8 NOT NULL DEFAULT 0,
    cached_tokens INT8 NOT NULL DEFAULT 0,
    output_tokens INT8 NOT NULL DEFAULT 0,
    embedding_tokens INT8 NOT NULL DEFAULT 0,
    cost_micro_usd INT8 NOT NULL DEFAULT 0,
    INDEX (created_at),
    INDEX (visitor_hash, environment, created_at)
);
