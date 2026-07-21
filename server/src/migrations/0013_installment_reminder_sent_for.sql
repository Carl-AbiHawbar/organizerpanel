-- Installment buyers previously got no advance warning before a plan defaults (only a
-- post-hoc "cancelled" notice from sweepInstallmentDefaults). reminder_sent_for tracks
-- which next_due_at a "payment due soon" reminder already went out for, so the new
-- sweepInstallmentReminders sweep (organizerRoutes.js) fires once per due date instead
-- of re-sending the same warning every hourly run.
ALTER TABLE organizer_installment_plans ADD COLUMN reminder_sent_for DATETIME NULL;
