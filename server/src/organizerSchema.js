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

// Check-ins are panel-owned so the shared buyer_orders table is never mutated
// by the scanning flow. One row per checked-in order (undo deletes the row).
const CREATE_CHECKINS = `
CREATE TABLE IF NOT EXISTS organizer_checkins (
  id VARCHAR(40) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  event_id VARCHAR(36) NOT NULL,
  order_id VARCHAR(40) NOT NULL,
  ticket_code VARCHAR(64),
  qty INT NOT NULL DEFAULT 1,
  source VARCHAR(20) NOT NULL DEFAULT 'manual',
  scanner_id VARCHAR(36),
  note VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_checkin_order (order_id),
  INDEX (org_id, event_id),
  FOREIGN KEY (org_id) REFERENCES organizer_orgs(id) ON DELETE CASCADE
)`;

const CREATE_SCANNERS = `
CREATE TABLE IF NOT EXISTS organizer_scanners (
  id VARCHAR(36) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  event_id VARCHAR(36),
  tag VARCHAR(40) NOT NULL DEFAULT 'gate:main',
  status VARCHAR(12) NOT NULL DEFAULT 'offline',
  scans INT NOT NULL DEFAULT 0,
  last_active DATETIME,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (org_id),
  FOREIGN KEY (org_id) REFERENCES organizer_orgs(id) ON DELETE CASCADE
)`;

const CREATE_WITHDRAWALS = `
CREATE TABLE IF NOT EXISTS organizer_withdrawals (
  id VARCHAR(20) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  amount_cents BIGINT NOT NULL,
  destination VARCHAR(255) NOT NULL,
  destination_id VARCHAR(36),
  phone VARCHAR(50),
  note VARCHAR(500),
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (org_id, created_at),
  FOREIGN KEY (org_id) REFERENCES organizer_orgs(id) ON DELETE CASCADE
)`;

const CREATE_PAYOUT_DESTINATIONS = `
CREATE TABLE IF NOT EXISTS organizer_payout_destinations (
  id VARCHAR(36) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  type VARCHAR(40) NOT NULL,
  details VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (org_id),
  FOREIGN KEY (org_id) REFERENCES organizer_orgs(id) ON DELETE CASCADE
)`;

const CREATE_PR_ACCOUNTS = `
CREATE TABLE IF NOT EXISTS organizer_pr_accounts (
  id VARCHAR(36) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  status VARCHAR(12) NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (org_id),
  FOREIGN KEY (org_id) REFERENCES organizer_orgs(id) ON DELETE CASCADE
)`;

const CREATE_PR_LINKS = `
CREATE TABLE IF NOT EXISTS organizer_pr_links (
  id VARCHAR(36) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  pr_account_id VARCHAR(36),
  event_id VARCHAR(36),
  code VARCHAR(24) NOT NULL,
  name VARCHAR(255) NOT NULL,
  commission INT NOT NULL DEFAULT 0,
  quota INT NOT NULL DEFAULT 0,
  expiry DATE,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_pr_code (code),
  INDEX (org_id),
  INDEX (event_id),
  FOREIGN KEY (org_id) REFERENCES organizer_orgs(id) ON DELETE CASCADE
)`;

/*
 * PR inventory allocations: tickets (or seat labels) handed to a promoter.
 * An 'active' allocation holds its full qty back from public sale; closing it
 * releases the unsold remainder while sold units stay off the market.
 */
const CREATE_PR_ALLOCATIONS = `
CREATE TABLE IF NOT EXISTS organizer_pr_allocations (
  id VARCHAR(36) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  pr_account_id VARCHAR(36) NOT NULL,
  pr_link_id VARCHAR(36),
  event_id VARCHAR(36) NOT NULL,
  ticket_type_id VARCHAR(64) NOT NULL,
  ticket_type_name VARCHAR(255) NOT NULL,
  unit_price_cents INT NOT NULL DEFAULT 0,
  qty INT NOT NULL,
  sold INT NOT NULL DEFAULT 0,
  commission INT NOT NULL DEFAULT 0,
  seats_json TEXT,
  status VARCHAR(12) NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (org_id),
  INDEX (event_id),
  INDEX (pr_account_id),
  FOREIGN KEY (org_id) REFERENCES organizer_orgs(id) ON DELETE CASCADE
)`;

const CREATE_REPORTS = `
CREATE TABLE IF NOT EXISTS organizer_reports (
  id VARCHAR(36) PRIMARY KEY,
  org_id VARCHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  frequency VARCHAR(20) NOT NULL DEFAULT 'weekly',
  recipients VARCHAR(500),
  last_sent DATETIME,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (org_id),
  FOREIGN KEY (org_id) REFERENCES organizer_orgs(id) ON DELETE CASCADE
)`;

async function tryAlter(sql) {
  try {
    await query(sql);
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME' && e.code !== 'ER_DUP_KEYNAME') throw e;
  }
}

// For tables owned by the public site (Tazaker-Elio) — they may not exist yet
// if this panel boots first, so a missing table is fine too.
async function tryAlterShared(sql) {
  try {
    await query(sql);
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME' && e.code !== 'ER_DUP_KEYNAME' && e.code !== 'ER_NO_SUCH_TABLE') throw e;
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
  await query(CREATE_CHECKINS);
  await query(CREATE_SCANNERS);
  await query(CREATE_WITHDRAWALS);
  await query(CREATE_PAYOUT_DESTINATIONS);
  await query(CREATE_PR_ACCOUNTS);
  await query(CREATE_PR_LINKS);
  await query(CREATE_PR_ALLOCATIONS);
  await query(CREATE_REPORTS);

  // Shared-table columns: additive, nullable/defaulted only (the public site's
  // explicit-column INSERTs must keep working — see Tazaker-Elio compatibility).
  await tryAlter('ALTER TABLE organizer_users ADD COLUMN org_id VARCHAR(36) NULL');
  await tryAlter('ALTER TABLE organizer_users ADD COLUMN is_root TINYINT(1) NOT NULL DEFAULT 0');
  await tryAlter('ALTER TABLE organizer_users ADD COLUMN display_name VARCHAR(255) NULL');
  await tryAlter(`ALTER TABLE organizer_users ADD COLUMN role VARCHAR(24) NOT NULL DEFAULT 'organizer'`);
  await tryAlter('ALTER TABLE organizer_users ADD COLUMN two_factor_enabled TINYINT(1) NOT NULL DEFAULT 0');
  await tryAlter('ALTER TABLE organizer_users ADD COLUMN last_login_at DATETIME NULL');
  await tryAlter('ALTER TABLE organizer_users ADD COLUMN password_changed_at DATETIME NULL');

  // Panel-owned org profile fields (Settings page).
  await tryAlter('ALTER TABLE organizer_orgs ADD COLUMN phone VARCHAR(50) NULL');
  await tryAlter('ALTER TABLE organizer_orgs ADD COLUMN website VARCHAR(255) NULL');
  await tryAlter('ALTER TABLE organizer_orgs ADD COLUMN description TEXT NULL');
  await tryAlter('ALTER TABLE organizer_orgs ADD COLUMN notify_json TEXT NULL');
  await tryAlter('ALTER TABLE organizer_orgs ADD COLUMN public_organizer_id VARCHAR(36) NULL');

  // Organizer profile picture + location + socials (Account / Settings pages).
  await tryAlter('ALTER TABLE organizer_orgs ADD COLUMN logo_url VARCHAR(500) NULL');
  await tryAlter('ALTER TABLE organizer_orgs ADD COLUMN city VARCHAR(255) NULL');
  await tryAlter('ALTER TABLE organizer_orgs ADD COLUMN address VARCHAR(500) NULL');
  await tryAlter('ALTER TABLE organizer_orgs ADD COLUMN socials_json TEXT NULL');

  // Free-form tags (JSON array, max 5 per item — enforced in routes). Panel-only columns.
  await tryAlter('ALTER TABLE organizer_events ADD COLUMN tags_json TEXT NULL');
  await tryAlter('ALTER TABLE organizer_pr_accounts ADD COLUMN tags_json TEXT NULL');
  await tryAlter('ALTER TABLE organizer_pr_links ADD COLUMN tags_json TEXT NULL');

  // Refund decision trail on the public site's buyer_refund_requests (additive,
  // nullable — the public site's INSERTs keep working without these columns).
  await tryAlterShared('ALTER TABLE buyer_refund_requests ADD COLUMN decided_at DATETIME NULL');
  await tryAlterShared('ALTER TABLE buyer_refund_requests ADD COLUMN decided_by VARCHAR(36) NULL');

  try {
    await query(
      'ALTER TABLE organizer_sessions MODIFY COLUMN token VARCHAR(80) NOT NULL'
    );
  } catch (_) {
    /* ignore */
  }

  // Additive indexes on shared tables. buyer_orders.event_id carries the hottest
  // join in the panel (getOrgOrders behind dashboard/orders/attendees/analytics);
  // without it every request full-scans buyer_orders.
  await tryAlterShared('ALTER TABLE buyer_orders ADD INDEX idx_buyer_orders_event (event_id)');
  await tryAlterShared('ALTER TABLE buyer_refund_requests ADD INDEX idx_refund_order (order_id)');
  await tryAlterShared('ALTER TABLE organizer_users ADD INDEX idx_organizer_users_org (org_id)');
  await tryAlterShared('ALTER TABLE organizer_sessions ADD INDEX idx_org_sessions_expires (expires_at)');
}
