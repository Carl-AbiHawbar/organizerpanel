-- Questionnaire Q64 (2026-07-16): the owner's answer specifies TWO reminders, "a week before
-- and again the day before" — the previous reminder_sent_for column tracked only ONE reminder
-- per due date. Split into two independent idempotency markers so both fire exactly once.
ALTER TABLE organizer_installment_plans ADD COLUMN reminder_week_sent_for DATETIME NULL;
ALTER TABLE organizer_installment_plans ADD COLUMN reminder_day_sent_for DATETIME NULL;
