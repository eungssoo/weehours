-- WeeHours D1 Schema (0001_init.sql)

CREATE TABLE IF NOT EXISTS spaces (
  code TEXT PRIMARY KEY,
  pin_hash TEXT NOT NULL DEFAULT '',
  partner_a_name TEXT NOT NULL DEFAULT 'Me',
  partner_b_name TEXT NOT NULL DEFAULT 'Her',
  partner_a_city TEXT NOT NULL DEFAULT 'Kangaroo Point, Brisbane',
  partner_a_lat REAL NOT NULL DEFAULT -27.4793,
  partner_a_lon REAL NOT NULL DEFAULT 153.0357,
  partner_a_tz TEXT NOT NULL DEFAULT 'Australia/Brisbane',
  partner_b_city TEXT NOT NULL DEFAULT 'Motherwell, Scotland',
  partner_b_lat REAL NOT NULL DEFAULT 55.7897,
  partner_b_lon REAL NOT NULL DEFAULT -3.9912,
  partner_b_tz TEXT NOT NULL DEFAULT 'Europe/London',
  partner_a_mood TEXT NOT NULL DEFAULT 'cozy',
  partner_a_mood_note TEXT NOT NULL DEFAULT '',
  partner_a_mood_updated_at INTEGER NOT NULL DEFAULT 0,
  partner_b_mood TEXT NOT NULL DEFAULT 'starry',
  partner_b_mood_note TEXT NOT NULL DEFAULT '',
  partner_b_mood_updated_at INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS signals (
  id TEXT PRIMARY KEY,
  space_code TEXT NOT NULL,
  sender_role TEXT NOT NULL, -- 'a' or 'b'
  local_date TEXT NOT NULL,  -- YYYY-MM-DD in sender's timezone
  tag TEXT NOT NULL DEFAULT 'thinking',
  created_at INTEGER NOT NULL,
  UNIQUE(space_code, sender_role, local_date)
);
CREATE INDEX IF NOT EXISTS idx_signals_space_created ON signals(space_code, created_at DESC);

CREATE TABLE IF NOT EXISTS voice_drops (
  id TEXT PRIMARY KEY,
  space_code TEXT NOT NULL,
  sender_role TEXT NOT NULL, -- 'a' or 'b'
  audio_data_url TEXT NOT NULL,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  caption TEXT NOT NULL DEFAULT '',
  sender_local_time TEXT NOT NULL DEFAULT '',
  partner_local_time TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_voice_drops_space_created ON voice_drops(space_code, created_at DESC);

CREATE TABLE IF NOT EXISTS missions (
  id TEXT PRIMARY KEY,
  space_code TEXT NOT NULL,
  date_key TEXT NOT NULL,      -- YYYY-MM-DD (UTC or partner morning date)
  target_role TEXT NOT NULL,   -- 'a' or 'b' (who completes it)
  author_role TEXT NOT NULL,   -- 'a' or 'b' (who assigned it)
  prompt_text TEXT NOT NULL,
  photo_data_url TEXT,
  caption TEXT NOT NULL DEFAULT '',
  stamp_a_time TEXT NOT NULL DEFAULT '',
  stamp_a_weather TEXT NOT NULL DEFAULT '',
  stamp_b_time TEXT NOT NULL DEFAULT '',
  stamp_b_weather TEXT NOT NULL DEFAULT '',
  completed_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_missions_space_created ON missions(space_code, created_at DESC);

CREATE TABLE IF NOT EXISTS daily_questions (
  id TEXT PRIMARY KEY,
  space_code TEXT NOT NULL,
  date_key TEXT NOT NULL,      -- YYYY-MM-DD (UTC)
  category TEXT NOT NULL DEFAULT 'daily',
  question_ko TEXT NOT NULL,
  question_en TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'curated', -- 'ai' or 'curated'
  answer_a TEXT,
  answered_a_at INTEGER,
  answer_b TEXT,
  answered_b_at INTEGER,
  created_at INTEGER NOT NULL,
  UNIQUE(space_code, date_key)
);
CREATE INDEX IF NOT EXISTS idx_questions_space_date ON daily_questions(space_code, date_key DESC);

CREATE TABLE IF NOT EXISTS bucket_items (
  id TEXT PRIMARY KEY,
  space_code TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'places', -- 'food' | 'places' | 'cozy' | 'adventure'
  note TEXT NOT NULL DEFAULT '',
  added_by TEXT NOT NULL DEFAULT 'a',
  done INTEGER NOT NULL DEFAULT 0,
  done_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bucket_space_created ON bucket_items(space_code, created_at DESC);
