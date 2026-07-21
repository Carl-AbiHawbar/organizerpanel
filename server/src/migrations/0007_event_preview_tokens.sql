-- Pre-publish storefront preview links. An organizer can mint a temporary, shareable
-- URL to preview how an event will look on the public storefront (Tazaker-Elio) BEFORE
-- it is submitted/approved — the storefront only serves public `events` (post-approval),
-- so the preview is served from a point-in-time public-shaped snapshot stored here and
-- read by Elio's GET /events/:id?pt=<token>. Opaque `prev_` token (mirrors org_/buy_),
-- one active row per event (UNIQUE event_id) so the shared URL stays stable across
-- re-mints, expiry-checked + revocable. Owned by org-panel (the minter); Elio ensures the
-- same table idempotently (0018) so boot order never breaks reads. Writes NOTHING to the
-- public catalog — admin approval stays the only path to a live event.
CREATE TABLE IF NOT EXISTS event_preview_tokens (
  token VARCHAR(64) PRIMARY KEY,
  event_id VARCHAR(36) NOT NULL,
  org_id VARCHAR(36) NULL,
  created_by_user_id VARCHAR(36) NULL,
  preview_json LONGTEXT NULL,             -- public-events-row-equivalent snapshot (title/images/date/venue/tickets/…)
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_preview_event (event_id),
  INDEX (expires_at)
);
