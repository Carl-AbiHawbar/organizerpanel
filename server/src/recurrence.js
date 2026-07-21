/**
 * Recurring events (Design C) — org-panel side.
 *
 * The organizer authors dates in the wizard as `wizard_json.recurrence.occurrences[]`. On save/sync
 * org-panel (a) pins `organizer_events.start_at` (→ public `events.date`) to the NEXT-upcoming
 * occurrence so dashboards + storefront discovery sort right, and (b) materializes the per-occurrence
 * inventory rows in `event_occurrences` so the storefront can show/sort them BEFORE any sale. Elio
 * re-materializes authoritatively (under a row lock) inside the POST /buyer/orders transaction and is
 * the only writer of `tickets_sold`. Keep this normalization byte-compatible with
 * Tazaker-Elio/server/src/recurrence.js and tazaker-admin/server/src/recurrence.js.
 * Contract: ../../.claude/agent-checkpoints/20260703-recurrent-event/_contract.md
 */

export function toDbDatetime(s) {
  if (!s) return null;
  let v = String(s).trim().replace('T', ' ');
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(v)) v += ':00';
  return v;
}

function toDate(s) {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Normalize wizard_json.recurrence → { enabled, occurrences:[{id,date,endDate,capacity,priceOverrides}] }. */
export function extractRecurrence(wizard) {
  const r = wizard?.recurrence;
  if (!r || r.enabled === false || !Array.isArray(r.occurrences)) return null;
  const seen = new Set();
  const occurrences = [];
  for (const o of r.occurrences) {
    if (!o || o.id == null || !o.date) continue;
    const id = String(o.id).slice(0, 40);
    if (!id || seen.has(id) || !toDate(o.date)) continue;
    seen.add(id);
    let capacity = null;
    if (o.capacity != null && o.capacity !== '') {
      const n = Math.floor(Number(o.capacity));
      capacity = Number.isFinite(n) && n >= 0 ? n : null;
    }
    let priceOverrides = null;
    if (o.priceOverrides && typeof o.priceOverrides === 'object' && !Array.isArray(o.priceOverrides)) {
      const clean = {};
      for (const [k, v] of Object.entries(o.priceOverrides)) {
        if (v === '' || v == null) continue;
        const price = Math.round(Number(v) * 100) / 100;
        if (Number.isFinite(price) && price >= 0) clean[String(k).slice(0, 40)] = price;
      }
      if (Object.keys(clean).length) priceOverrides = clean;
    }
    occurrences.push({ id, date: String(o.date), endDate: o.endDate ? String(o.endDate) : null, capacity, priceOverrides });
  }
  if (!occurrences.length) return null;
  occurrences.sort((a, b) => toDate(a.date) - toDate(b.date));
  occurrences.forEach((o, i) => { o.sortOrder = i; });
  return { enabled: true, occurrences };
}

/** Next-upcoming occurrence date string, or the first if all past, or null. */
export function nextOccurrenceDate(wizard, now = new Date()) {
  const rec = extractRecurrence(wizard);
  if (!rec) return null;
  const parsed = rec.occurrences
    .map((o) => ({ o, t: toDate(o.date)?.getTime() }))
    .filter((x) => Number.isFinite(x.t))
    .sort((a, b) => a.t - b.t);
  if (!parsed.length) return null;
  const future = parsed.find((x) => x.t >= now.getTime());
  return (future || parsed[0]).o.date;
}

/**
 * UPSERT event_occurrences from wizard.recurrence via `run(sql, params)` (org-panel's `q`/`query`,
 * which runs a statement). Preserves tickets_sold; cancels (never deletes) rows dropped from the
 * wizard. No-op-safe for non-recurring events. Runs inside the caller's transaction.
 */
export async function materializeOccurrences(run, eventId, wizard) {
  const rec = extractRecurrence(wizard);
  if (!rec) {
    await run("UPDATE event_occurrences SET status='cancelled' WHERE event_id = ?", [eventId]);
    return [];
  }
  const keep = [];
  for (const o of rec.occurrences) {
    keep.push(o.id);
    await run(
      `INSERT INTO event_occurrences
         (id, event_id, occurrence_date, end_date, capacity, price_overrides_json, status, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, 'active', ?)
       ON DUPLICATE KEY UPDATE
         occurrence_date = VALUES(occurrence_date), end_date = VALUES(end_date),
         capacity = VALUES(capacity), price_overrides_json = VALUES(price_overrides_json),
         status = 'active', sort_order = VALUES(sort_order)`,
      [o.id, eventId, toDbDatetime(o.date), o.endDate ? toDbDatetime(o.endDate) : null, o.capacity,
       o.priceOverrides ? JSON.stringify(o.priceOverrides) : null, o.sortOrder],
    );
  }
  await run(
    `UPDATE event_occurrences SET status='cancelled'
       WHERE event_id = ? AND id NOT IN (${keep.map(() => '?').join(',')})`,
    [eventId, ...keep],
  );
  return rec.occurrences;
}
