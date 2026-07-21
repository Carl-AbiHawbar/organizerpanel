-- Co-hosting: multiple organizers collaborate on a single event with granular
-- permissions + a revenue split (basis points). The lead is organizer_events.org_id;
-- accepted rows (incl the lead row) sum revenue_share_bps to 10000.
CREATE TABLE IF NOT EXISTS organizer_event_collaborators (
  id VARCHAR(36) PRIMARY KEY,
  event_id VARCHAR(36) NOT NULL,
  org_id VARCHAR(36) NOT NULL,
  lead_org_id VARCHAR(36) NOT NULL,
  role VARCHAR(16) NOT NULL DEFAULT 'cohost',      -- 'lead' | 'cohost' | 'presenter' | 'supporter'
  status VARCHAR(16) NOT NULL DEFAULT 'invited',   -- 'invited' | 'accepted' | 'declined' | 'revoked'
  permissions_json TEXT NULL,                       -- {"events":"view","orders":"view","attendees":"view","checkin":"edit","analytics":"view","finance":"view"}
  revenue_share_bps INT NOT NULL DEFAULT 0,         -- basis points 0..10000; shares across all accepted rows (incl lead) sum to 10000
  invited_by_user_id VARCHAR(36) NULL,
  sort_order INT NOT NULL DEFAULT 0,                -- public display order (lead=0)
  invited_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  responded_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_event_org (event_id, org_id),
  INDEX (event_id),
  INDEX (org_id, status)
);

-- Links a control-room org to a public artist when the org was created by promoting an artist.
ALTER TABLE organizer_orgs ADD COLUMN artist_id VARCHAR(36) NULL;
