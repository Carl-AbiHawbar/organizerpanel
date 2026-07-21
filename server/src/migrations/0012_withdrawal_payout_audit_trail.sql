-- Payout audit trail (2026-07-11 hardening pass): a withdrawal marked 'paid' now requires a
-- transaction reference and may carry an optional proof-of-transfer file. approved_by/approved_at
-- already track WHO/WHEN approved (tazaker-admin/server/src/adminSchema.js) — paid_by/paid_at add
-- the symmetric pair for the paid step, since nothing tracked who marked a payout paid before this.
ALTER TABLE organizer_withdrawals ADD COLUMN reference VARCHAR(255) NULL;
ALTER TABLE organizer_withdrawals ADD COLUMN proof_file_path VARCHAR(500) NULL;
ALTER TABLE organizer_withdrawals ADD COLUMN paid_by VARCHAR(36) NULL;
ALTER TABLE organizer_withdrawals ADD COLUMN paid_at DATETIME NULL;
