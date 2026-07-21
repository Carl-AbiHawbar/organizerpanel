-- Reader/writer-side mirror of Elio's buyer_event_waitlist (Elio migration 0023 owns it).
-- org-panel's refund-release hook (executeOrganizerRefund) needs to notify the oldest waiting
-- buyer when a refund/cancellation frees a spot; created idempotently here too so that write
-- never fails on boot order — same "reader ensures the shared table" pattern as
-- event_preview_tokens (Elio 0018 / org-panel 0007) and admin_badge_requests. Additive-only,
-- keep this schema byte-identical to Elio's 0023.
CREATE TABLE IF NOT EXISTS buyer_event_waitlist (
  id VARCHAR(40) PRIMARY KEY,
  event_id VARCHAR(64) NOT NULL,
  occurrence_id VARCHAR(40) NULL,
  ticket_type_id VARCHAR(40) NULL,
  buyer_user_id VARCHAR(36) NOT NULL,
  email VARCHAR(255) NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'waiting',
  joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  notified_at DATETIME NULL,
  purchase_token VARCHAR(64) NULL,
  expires_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_waitlist_entry (event_id, ticket_type_id, buyer_user_id),
  INDEX idx_waitlist_event (event_id, status),
  INDEX idx_waitlist_token (purchase_token)
);
