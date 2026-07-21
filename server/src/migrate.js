// T11: ONE shared migration system across the three Tazaker apps (same module copied per repo,
// like db.js/totp.js). It records every applied step in the shared `schema_migrations` version
// table, runs each step exactly once, and FAILS LOUD (throws) instead of swallowing SQL errors.
//
// Ownership rule (one owner per shared table's forward DDL):
//   - Tazaker-Elio  : catalog (events, artists, organizers, hero_slides), buyer_*, and the
//                     organizer identity tables it creates (organizer_users, organizer_sessions).
//   - org-panel     : organizer_* (orgs/events/wallet/withdrawals/checkins/PR/installments/…).
//   - tazaker-admin : admin_*.
// The existing boot-time ensure*Schema remains as an idempotent BASELINE for the already-applied
// schema; NEW/forward changes go through versioned files in ./migrations and are tracked here.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { query, getPool } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// MySQL error codes for DDL whose end-state is already in place. Additive migrations
// are idempotent by design, so a re-run after a partial apply — or when a column/table/
// index was already created by the baseline ensure*Schema — must NOT crash-loop the
// server. Treat these as no-ops (log + continue) so the migration still completes and
// gets recorded. Every OTHER error still throws (fail loud on real problems).
const IDEMPOTENT_DDL_CODES = new Set([
  'ER_DUP_FIELDNAME',          // 1060 – ADD COLUMN that already exists
  'ER_TABLE_EXISTS_ERROR',     // 1050 – CREATE TABLE that already exists (no IF NOT EXISTS)
  'ER_DUP_KEYNAME',            // 1061 – ADD INDEX/KEY that already exists
  'ER_CANT_DROP_FIELD_OR_KEY', // 1091 – DROP COLUMN/INDEX that isn't there
  'ER_DUP_KEY',                // 1022 – duplicate unique key
  'ER_FK_DUP_NAME',            // 1826 – duplicate foreign-key constraint name
]);

async function ensureMigrationsTable() {
  await query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       id VARCHAR(191) PRIMARY KEY,
       app VARCHAR(64) NOT NULL,
       applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
     )`
  );
}

/** Split a .sql file into individual statements (simple `;`-terminated; keep migrations simple). */
function splitStatements(sql) {
  return sql
    .replace(/^\s*--.*$/gm, '')
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Apply any not-yet-applied .sql files in `dir`, in lexical order, each in its own connection.
 * Migration id is namespaced by app (`<app>:<filename>`) so the three apps share one ledger
 * without colliding. Throws on the first failure (no error swallowing).
 */
export async function runMigrations(appName, dir = path.join(__dirname, 'migrations')) {
  await ensureMigrationsTable();
  if (!fs.existsSync(dir)) return { applied: [] };
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const appliedRows = await query('SELECT id FROM schema_migrations');
  const done = new Set(appliedRows.map((r) => r.id));
  const pool = await getPool();
  const applied = [];
  for (const file of files) {
    const id = `${appName}:${file}`;
    if (done.has(id)) continue;
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    const conn = await pool.getConnection();
    try {
      for (const stmt of splitStatements(sql)) {
        try {
          await conn.query(stmt);
        } catch (e) {
          if (IDEMPOTENT_DDL_CODES.has(e.code)) {
            console.warn(`[migrate] ${id}: statement already applied (${e.code}), skipping — ${e.sqlMessage || e.message}`);
            continue;
          }
          throw e;
        }
      }
      await conn.query('INSERT INTO schema_migrations (id, app) VALUES (?, ?)', [id, appName]);
      applied.push(id);
      console.log(`[migrate] applied ${id}`);
    } catch (e) {
      console.error(`[migrate] FAILED ${id}: ${e.message}`);
      throw e;
    } finally {
      conn.release();
    }
  }
  return { applied };
}
