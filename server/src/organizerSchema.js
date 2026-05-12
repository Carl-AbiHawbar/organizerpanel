import { query } from './db.js';

const CREATE_ORGS = `
CREATE TABLE IF NOT EXISTS organizer_orgs (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`;

const CREATE_PERMISSIONS = `
CREATE TABLE IF NOT EXISTS organizer_permissions (
  organizer_user_id VARCHAR(36) NOT NULL,
  module VARCHAR(32) NOT NULL,
  level ENUM('none','view','edit') NOT NULL DEFAULT 'none',
  PRIMARY KEY (organizer_user_id, module),
  FOREIGN KEY (organizer_user_id) REFERENCES organizer_users(id) ON DELETE CASCADE
)`;

const CREATE_VENUES = `
CREATE TABLE IF NOT EXISTS organizer_venues (
  id VARCHAR(36) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  address VARCHAR(500),
  city VARCHAR(255),
  lat DECIMAL(10,7),
  lng DECIMAL(10,7),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (org_id) REFERENCES organizer_orgs(id) ON DELETE CASCADE,
  INDEX (org_id)
)`;

const CREATE_ORG_EVENTS = `
CREATE TABLE IF NOT EXISTS organizer_events (
  id VARCHAR(36) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  cover_image VARCHAR(500),
  category_type VARCHAR(120),
  start_at DATETIME,
  end_at DATETIME,
  venue_id VARCHAR(36),
  venue_name VARCHAR(255),
  venue_city VARCHAR(255),
  status VARCHAR(24) NOT NULL DEFAULT 'draft',
  rejection_note TEXT,
  pending_note VARCHAR(500),
  ticketing_mode VARCHAR(20) NOT NULL DEFAULT 'normal',
  capacity INT DEFAULT 0,
  tickets_sold INT DEFAULT 0,
  checkins INT DEFAULT 0,
  gross_revenue_cents BIGINT DEFAULT 0,
  net_revenue_cents BIGINT DEFAULT 0,
  wizard_json LONGTEXT,
  series_id VARCHAR(36),
  duplicate_of_id VARCHAR(36),
  pass_days INT DEFAULT 1,
  full_pass_only TINYINT(1) DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (org_id) REFERENCES organizer_orgs(id) ON DELETE CASCADE,
  INDEX (org_id, status),
  INDEX (org_id, updated_at)
)`;

const CREATE_AUDIT = `
CREATE TABLE IF NOT EXISTS organizer_audit (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36),
  action VARCHAR(120) NOT NULL,
  detail TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (org_id, created_at),
  INDEX (org_id, user_id)
)`;

const CREATE_WALLET = `
CREATE TABLE IF NOT EXISTS organizer_wallet (
  org_id VARCHAR(36) PRIMARY KEY,
  balance_cents BIGINT NOT NULL DEFAULT 0,
  FOREIGN KEY (org_id) REFERENCES organizer_orgs(id) ON DELETE CASCADE
)`;

const CREATE_ORDERS = `
CREATE TABLE IF NOT EXISTS organizer_orders (
  id VARCHAR(36) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  event_id VARCHAR(36) NOT NULL,
  buyer_name VARCHAR(255) NOT NULL,
  buyer_email VARCHAR(255),
  amount_cents BIGINT NOT NULL DEFAULT 0,
  status VARCHAR(32) DEFAULT 'confirmed',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX (org_id, created_at),
  INDEX (event_id)
)`;

async function tryAlter(sql) {
  try {
    await query(sql);
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME' && e.code !== 'ER_DUP_KEYNAME') throw e;
  }
}

export async function ensureOrganizerSchema() {
  await query(CREATE_ORGS);
  await query(CREATE_PERMISSIONS);
  await query(CREATE_VENUES);
  await query(CREATE_ORG_EVENTS);
  await query(CREATE_AUDIT);
  await query(CREATE_WALLET);
  await query(CREATE_ORDERS);

  await tryAlter('ALTER TABLE organizer_users ADD COLUMN org_id VARCHAR(36) NULL');
  await tryAlter('ALTER TABLE organizer_users ADD COLUMN is_root TINYINT(1) NOT NULL DEFAULT 0');
  await tryAlter('ALTER TABLE organizer_users ADD COLUMN display_name VARCHAR(255) NULL');
  await tryAlter(`ALTER TABLE organizer_users ADD COLUMN role VARCHAR(24) NOT NULL DEFAULT 'organizer'`);
  await tryAlter('ALTER TABLE organizer_users ADD COLUMN two_factor_enabled TINYINT(1) NOT NULL DEFAULT 0');

  try {
    await query(
      'ALTER TABLE organizer_sessions MODIFY COLUMN token VARCHAR(80) NOT NULL'
    );
  } catch (_) {
    /* ignore */
  }
}
