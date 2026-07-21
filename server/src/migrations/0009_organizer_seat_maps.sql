-- G19 fix: Seat Map Studio was localStorage-only ("no backend endpoint exists for seat maps
-- yet") — an organizer's seat-map library was trapped in one browser profile. This table backs
-- a real organizer_* CRUD endpoint; the client seatMap.ts save/load calls swap their localStorage
-- read/write for this endpoint with no change to the editor/canvas code (same SeatMap JSON shape,
-- just server-persisted instead of keyed in localStorage by org id).
CREATE TABLE IF NOT EXISTS organizer_seat_maps (
  id VARCHAR(40) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  name VARCHAR(200) NOT NULL,
  map_json LONGTEXT NOT NULL,
  created_by_user_id VARCHAR(36) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_seatmaps_org (org_id)
);
