/**
 * Phase 3 settings console (org-panel side) — shared read client for `platform_settings`.
 * Admin owns the table + writes it (tazaker-admin's settings console); this file is the ONE place
 * org-panel loads it from, so every settings-backed value (fees, checkout limits, installment
 * bounds, session TTL, etc.) shares a single 60s cache instead of one ad-hoc query per key.
 *
 * Mirror of Tazaker-Elio/server/src/settingsClient.js (independent file, identical pattern, not
 * shared code — each repo has its own copy of this client, same as installmentMath.js).
 *
 * Usage pattern: `await warmSettingsCache()` once near the top of a request/handler, then read
 * through the synchronous getters below for the rest of that request. A stale/failed load never
 * throws — it just serves whatever was last cached (or the caller's fallback on a cold read), so a
 * transient DB hiccup can't break the organizer panel.
 */
import { query } from './db.js';

const CACHE_TTL_MS = 60_000;
let _cache = new Map(); // setting_key -> setting_value (raw string, as stored)
let _loadedAt = 0;
let _inFlight = null;

async function reload() {
  const rows = await query('SELECT setting_key, setting_value FROM platform_settings');
  const map = new Map();
  for (const r of rows) map.set(r.setting_key, r.setting_value);
  _cache = map;
  _loadedAt = Date.now();
}

/** Ensure the cache is fresh (<=60s old). Call this once before a batch of synchronous reads. */
export async function warmSettingsCache() {
  if (Date.now() - _loadedAt < CACHE_TTL_MS) return;
  if (_inFlight) return _inFlight;
  _inFlight = reload()
    .catch((err) => {
      // Keep serving the stale cache (or empty on a cold start) rather than throwing — every getter
      // below falls back to its caller-supplied default when a key is missing, so this fails soft.
      console.error('[settingsClient] reload failed, serving cached/fallback values:', err?.message || err);
    })
    .finally(() => { _inFlight = null; });
  return _inFlight;
}

/** Raw string value for a key, or null if unset/never loaded. Synchronous — read after warmSettingsCache(). */
export function getSettingRaw(key) {
  return _cache.has(key) ? _cache.get(key) : null;
}

export function getSettingNumber(key, fallback) {
  const raw = getSettingRaw(key);
  if (raw == null || raw === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export function getSettingBool(key, fallback) {
  const raw = getSettingRaw(key);
  if (raw == null || raw === '') return fallback;
  return raw === '1' || raw === 'true';
}

export function getSettingJSON(key, fallback) {
  const raw = getSettingRaw(key);
  if (raw == null || raw === '') return fallback;
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return fallback;
  }
}
