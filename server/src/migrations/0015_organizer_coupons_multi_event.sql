-- Owner decision Q50 (2026-07-19): a coupon should not be locked to exactly one event — the
-- organizer can assign it to all events, one, two, three, or however many they pick. Additive:
-- event_id stays NOT NULL and keeps working exactly as today for existing single-event coupons
-- (its FK/index/uq constraints are untouched); event_ids_json is the new multi-event scope, only
-- populated when the organizer picks more than one event. NULL here means "use event_id as-is".
ALTER TABLE organizer_coupons ADD COLUMN event_ids_json TEXT NULL;
