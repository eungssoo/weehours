-- WeeHours Migration 0002: Wake/Sleep schedule, Q&A Mood Stickers, Mission Reference Photo, Web Push Subscriptions

ALTER TABLE spaces ADD COLUMN partner_a_wake TEXT NOT NULL DEFAULT '07:30';
ALTER TABLE spaces ADD COLUMN partner_a_sleep TEXT NOT NULL DEFAULT '23:30';
ALTER TABLE spaces ADD COLUMN partner_b_wake TEXT NOT NULL DEFAULT '07:30';
ALTER TABLE spaces ADD COLUMN partner_b_sleep TEXT NOT NULL DEFAULT '23:30';

ALTER TABLE daily_questions ADD COLUMN mood_a TEXT;
ALTER TABLE daily_questions ADD COLUMN mood_b TEXT;

ALTER TABLE missions ADD COLUMN prompt_photo_data_url TEXT;

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  space_code TEXT NOT NULL,
  role TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'ko',
  updated_at INTEGER NOT NULL,
  UNIQUE(space_code, role, endpoint)
);
CREATE INDEX IF NOT EXISTS idx_push_subs_space_role ON push_subscriptions(space_code, role);
