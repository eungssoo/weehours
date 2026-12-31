-- WeeHours D1 Migration (0006_archive_interactions.sql)
-- Adds heart likes and short one-line comments on Q&A and Mission archive entries.

CREATE TABLE IF NOT EXISTS archive_likes (
  space_code TEXT NOT NULL,
  target_type TEXT NOT NULL, -- 'question' | 'mission'
  target_id TEXT NOT NULL,
  role TEXT NOT NULL,        -- 'a' | 'b'
  created_at INTEGER NOT NULL,
  PRIMARY KEY (space_code, target_type, target_id, role)
);
CREATE INDEX IF NOT EXISTS idx_archive_likes_space ON archive_likes(space_code);

CREATE TABLE IF NOT EXISTS archive_comments (
  id TEXT PRIMARY KEY,
  space_code TEXT NOT NULL,
  target_type TEXT NOT NULL, -- 'question' | 'mission'
  target_id TEXT NOT NULL,
  author_role TEXT NOT NULL, -- 'a' | 'b'
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_archive_comments_space ON archive_comments(space_code, created_at ASC);
