-- Owner decision Q531 (2026-07-19): "they can be deleted, they keep on appearing on the platform
-- admin panel with who this coupon organizer belong tho, but organizer can delete." A hard DELETE
-- can't satisfy "still appears on admin" — soft-delete instead. Additive, nullable: NULL = not
-- deleted (every existing row's live behavior is unchanged).
ALTER TABLE organizer_coupons ADD COLUMN deleted_at TIMESTAMP NULL;
