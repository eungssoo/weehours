-- WeeHours D1 Migration (0004_signal_message.sql)
-- Adds optional custom message text to once-a-day signals.

ALTER TABLE signals ADD COLUMN message TEXT NOT NULL DEFAULT '';
