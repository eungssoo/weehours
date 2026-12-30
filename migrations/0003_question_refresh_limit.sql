-- WeeHours Migration 0003: Per-profile 1x/day question refresh limit

ALTER TABLE daily_questions ADD COLUMN refreshed_a INTEGER NOT NULL DEFAULT 0;
ALTER TABLE daily_questions ADD COLUMN refreshed_b INTEGER NOT NULL DEFAULT 0;
