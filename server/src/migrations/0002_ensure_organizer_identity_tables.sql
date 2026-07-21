-- T11/F6: make org-panel (the organizer authority) self-sufficient for the organizer identity tables
-- instead of depending on Tazaker-Elio's seed having run first (boot-order hazard). CREATE IF NOT
-- EXISTS is a no-op when Elio already created them; org-panel's ensureOrganizerSchema then ALTERs in
-- the org_id/is_root/role/2FA columns as before. Canonical base columns mirror Elio's seed.
CREATE TABLE IF NOT EXISTS organizer_users (
  id VARCHAR(36) PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  first_name VARCHAR(255) NULL,
  last_name VARCHAR(255) NULL,
  phone_number VARCHAR(50),
  country VARCHAR(100),
  google_sub VARCHAR(255) NULL,
  apple_sub VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_organizer_google_sub (google_sub),
  UNIQUE KEY uq_organizer_apple_sub (apple_sub)
);
CREATE TABLE IF NOT EXISTS organizer_sessions (
  token VARCHAR(80) PRIMARY KEY,
  organizer_user_id VARCHAR(36) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (organizer_user_id) REFERENCES organizer_users(id) ON DELETE CASCADE
);
