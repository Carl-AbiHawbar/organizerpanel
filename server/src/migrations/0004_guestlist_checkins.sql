CREATE TABLE IF NOT EXISTS organizer_guestlist_checkins (
  id VARCHAR(40) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  event_id VARCHAR(36) NOT NULL,
  guest_key VARCHAR(255) NOT NULL,
  slot INT NOT NULL DEFAULT 0,
  source VARCHAR(20) NOT NULL DEFAULT 'manual',
  scanner_id VARCHAR(36),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_guestlist_slot (event_id, guest_key, slot),
  INDEX idx_guestlist_checkins_org_event (org_id, event_id),
  FOREIGN KEY (org_id) REFERENCES organizer_orgs(id) ON DELETE CASCADE
);
