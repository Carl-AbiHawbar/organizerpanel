-- T13/T11: organizer_orders was an orphan table — created at boot but never read/written by any of
-- the three apps (real orders live in the shared buyer_orders). org-panel owns organizer_* DDL, so
-- the drop is recorded here. Safe: the table is empty.
DROP TABLE IF EXISTS organizer_orders;
