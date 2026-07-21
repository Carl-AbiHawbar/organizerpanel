-- Owner decision Q525/Q526 (2026-07-19): "the organizer should be able to configure either the
-- coupon is used per ticket or per order ... however the organizer configured the coupon it
-- should behave he has full control". Additive: default 'per_order' keeps every existing coupon's
-- live behavior unchanged (one use per order, fixed discount applied once to the order) until an
-- organizer explicitly switches a coupon to 'per_ticket'.
ALTER TABLE organizer_coupons ADD COLUMN usage_mode ENUM('per_order','per_ticket') NOT NULL DEFAULT 'per_order';
