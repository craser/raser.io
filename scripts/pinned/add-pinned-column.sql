-- ABOUTME: Adds the blog_entries.pinned flag that lets the publisher pin a post to the top of the blog.
-- ABOUTME: Run by hand in the CockroachDB Cloud SQL shell; blog_publisher's table-level UPDATE grant already covers the new column.

ALTER TABLE blog_entries ADD COLUMN IF NOT EXISTS pinned BOOL NOT NULL DEFAULT false;
