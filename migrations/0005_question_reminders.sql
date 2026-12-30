-- WeeHours D1 Migration (0005_question_reminders.sql)
-- Deduplicates daily 23:00 local-time question reminder push notifications per partner/day.

CREATE TABLE IF NOT EXISTS question_reminders (
  space_code TEXT NOT NULL,
  role TEXT NOT NULL,
  local_date TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (space_code, role, local_date)
);
