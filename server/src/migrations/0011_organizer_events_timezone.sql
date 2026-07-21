-- G3 fix: event dates are stored/rendered as naive local time with no per-event timezone concept
-- (server/src/index.js formatHeroDateLine explicitly relies on "mysql2 parses DATETIME columns as
-- local-time Date objects"). Not urgent at the platform's current single-region (Lebanon/MENA)
-- scope per the finding's own note, but a cheap additive column now avoids a harder migration
-- later. NULL means "assume the platform default timezone" (today's existing behavior,
-- unchanged) — only an event that explicitly sets one gets timezone-aware formatting.
ALTER TABLE organizer_events ADD COLUMN timezone VARCHAR(64) NULL;
