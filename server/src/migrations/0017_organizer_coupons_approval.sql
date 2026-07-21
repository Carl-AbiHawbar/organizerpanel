-- Owner decisions Q56/Q57/Q534 (2026-07-19): every organizer-created coupon must be approved by
-- tazaker-admin before it goes live at checkout; only promoter/PR codes (a separate table,
-- organizer_pr_links, not touched here) are exempt and stay auto-approved. Additive: default
-- 'approved' keeps every EXISTING coupon working exactly as before (they were all already live);
-- only NEW coupons created after this ships are inserted as 'pending' by organizerRoutes.js.
ALTER TABLE organizer_coupons
  ADD COLUMN approval_status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'approved';
ALTER TABLE organizer_coupons ADD COLUMN approval_notes TEXT NULL;
ALTER TABLE organizer_coupons ADD COLUMN approved_by VARCHAR(64) NULL;
ALTER TABLE organizer_coupons ADD COLUMN approved_at TIMESTAMP NULL;
