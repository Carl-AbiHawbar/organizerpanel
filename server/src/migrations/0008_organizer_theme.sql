-- Per-user UI theme preference (dark/light), account-level so it follows the organizer
-- across browsers/devices instead of living only in that browser's localStorage. NULL
-- means "no explicit choice yet" — the app still defaults to dark until the user picks.
ALTER TABLE organizer_users ADD COLUMN theme VARCHAR(8) NULL;
