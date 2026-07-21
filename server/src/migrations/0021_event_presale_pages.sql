-- IN20: organizer-created presale signup pages. An organizer mints one shareable public link per
-- event (before it's on sale) that collects signups via an organizer-defined form (name/email/
-- custom fields). Unprefixed `event_presale_*` (not `organizer_*`) because Elio's public
-- storefront reads/writes these directly by name — same cross-repo shared-table convention as
-- `event_preview_tokens` (org-panel mints, Elio mirrors idempotently, 0007/0018). One row per
-- event (UNIQUE event_id) so the public URL stays stable across re-configuration.
-- NOTE: org-panel's boot path applies schema via organizerSchema.js's ensureOrganizerSchema()
-- (CREATE_PRESALE_PAGES/CREATE_PRESALE_SIGNUPS), not this ./migrations runner — this file exists
-- for the same historical/reviewable record as the other files in this directory.
CREATE TABLE IF NOT EXISTS event_presale_pages (
  token VARCHAR(64) PRIMARY KEY,
  event_id VARCHAR(36) NOT NULL,
  org_id VARCHAR(36) NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  headline VARCHAR(255) NULL,
  description TEXT NULL,
  fields_json LONGTEXT NULL,
  created_by_user_id VARCHAR(36) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_presale_event (event_id),
  INDEX idx_presale_enabled (enabled)
);

CREATE TABLE IF NOT EXISTS event_presale_signups (
  id VARCHAR(36) PRIMARY KEY,
  token VARCHAR(64) NOT NULL,
  event_id VARCHAR(36) NOT NULL,
  data_json LONGTEXT NOT NULL,
  email VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_presale_signup_token (token),
  INDEX idx_presale_signup_event (event_id)
);
