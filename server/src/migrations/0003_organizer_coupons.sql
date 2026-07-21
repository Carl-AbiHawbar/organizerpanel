-- Discount coupons organizers attach to events (optionally scoped to ticket types / seats).
CREATE TABLE IF NOT EXISTS organizer_coupons (
  id VARCHAR(36) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  event_id VARCHAR(36) NOT NULL,
  code VARCHAR(32) NOT NULL,
  name VARCHAR(255) NOT NULL,
  discount_type VARCHAR(12) NOT NULL DEFAULT 'percent',
  discount_value DECIMAL(10,2) NOT NULL,
  min_purchase DECIMAL(10,2) NULL,
  max_discount DECIMAL(10,2) NULL,
  max_uses INT NULL,
  used_count INT NOT NULL DEFAULT 0,
  ticket_type_ids_json TEXT NULL,
  seats_json TEXT NULL,
  starts_at DATETIME NULL,
  expires_at DATETIME NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  disabled_by_admin TINYINT(1) NOT NULL DEFAULT 0,
  admin_notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_coupon_code (code),
  INDEX (org_id),
  INDEX (event_id),
  FOREIGN KEY (org_id) REFERENCES organizer_orgs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS organizer_coupon_redemptions (
  id VARCHAR(40) PRIMARY KEY,
  coupon_id VARCHAR(36) NOT NULL,
  order_id VARCHAR(40) NOT NULL,
  buyer_user_id VARCHAR(36) NOT NULL,
  discount_amount DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (coupon_id),
  INDEX (order_id),
  UNIQUE KEY uq_coupon_order (coupon_id, order_id)
);
