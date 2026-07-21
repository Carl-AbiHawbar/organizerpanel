-- Owner decision Q69 (2026-07-19): a missed installment gets a ONE-HOUR "grace-hour" window (distinct
-- from the existing organizer_installment_plans.grace_days multi-day default-sweep grace period). If the
-- buyer pays within that hour, a 10% late fee (of the original ticket price) is charged on top and counted
-- as extra platform-fee revenue. late_fee_cents records that charge per payment chunk (0 = no late fee).
ALTER TABLE organizer_installment_payments ADD COLUMN late_fee_cents BIGINT NOT NULL DEFAULT 0;
