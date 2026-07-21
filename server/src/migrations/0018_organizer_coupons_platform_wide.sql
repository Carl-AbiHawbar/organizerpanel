-- Owner decision Q51 (2026-07-19): coupon creation must be allowed for organizers (their own
-- events) AND platform admins (site-wide promos usable across any organizer's events). Relax
-- org_id/event_id from NOT NULL to NULL so tazaker-admin can insert a coupon row with both NULL
-- to mean "platform-wide, usable at any event, no owning organizer" — additive, widens the column
-- rather than dropping/renaming it, so every existing organizer-scoped coupon (org_id/event_id
-- always set) is completely unaffected. The checkout read side (buyer-account.js
-- validateCouponForCheckout) treats org_id IS NULL AND event_id IS NULL AND event_ids_json IS
-- NULL as "matches any event".
ALTER TABLE organizer_coupons MODIFY COLUMN org_id VARCHAR(36) NULL;
ALTER TABLE organizer_coupons MODIFY COLUMN event_id VARCHAR(36) NULL;
