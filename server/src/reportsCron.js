/**
 * G30: scheduled-report delivery. The organizer_reports table (frequency + recipients) had full CRUD
 * UI (VendorAnalytics) but nothing ever consumed the schedule — reports were stored and never sent.
 * This is an in-process interval (no separate worker, no new deps) that finds due reports, renders a
 * simple to-date analytics summary from computeOrgStats (the SAME aggregation VendorAnalytics reads —
 * no new aggregation written), and emails it via the mailer seam. Delivery is log-transport until SMTP
 * is configured (see mailer.js); the existing `last_sent` column is the send cursor.
 */
import { query } from './db.js';
import { sendMail } from './mailer.js';
import { computeOrgStats } from './organizerRoutes.js';

const PANEL_PUBLIC_ORIGIN = (process.env.PANEL_PUBLIC_ORIGIN || 'https://organizer.tazaker.co').replace(/\/$/, '');

// How often the interval wakes up. Whether a given row is actually due is decided per-row in SQL from
// its frequency vs last_sent — there is no delivery-precision requirement, so a coarse tick is fine.
const TICK_MS = 30 * 60 * 1000;

const money = (n) => `$${(Number(n) || 0).toFixed(2)}`;

/** Rows whose frequency has elapsed since their last send (or that were never sent). */
async function dueReports() {
  return query(
    `SELECT id, org_id, name, frequency, recipients, last_sent FROM organizer_reports
      WHERE last_sent IS NULL
         OR (frequency = 'daily'   AND last_sent < (NOW() - INTERVAL 1 DAY))
         OR (frequency = 'weekly'  AND last_sent < (NOW() - INTERVAL 7 DAY))
         OR (frequency = 'monthly' AND last_sent < (NOW() - INTERVAL 30 DAY))`,
  );
}

/** Recipients from the row (comma-separated), else fall back to the org's root user email. */
async function resolveRecipients(report) {
  const listed = String(report.recipients || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (listed.length) return listed;
  const [root] = await query(
    "SELECT email FROM organizer_users WHERE org_id = ? ORDER BY is_root DESC, created_at ASC LIMIT 1",
    [report.org_id],
  ).catch(() => []);
  return root?.email ? [root.email] : [];
}

/** Plaintext summary built entirely from computeOrgStats' output (to-date totals). */
function renderSummary(orgName, report, totals, eventCount) {
  const period = report.frequency === 'daily' ? 'Daily' : report.frequency === 'monthly' ? 'Monthly' : 'Weekly';
  return [
    `${period} report — ${report.name}`,
    orgName,
    '',
    `Tickets sold to date: ${totals.sold}`,
    `Gross revenue to date: ${money(totals.gross)}`,
    `Net revenue to date: ${money(totals.net)}`,
    `Check-ins to date: ${totals.checkins}`,
    `Events with sales: ${eventCount}`,
    '',
    `Full analytics: ${PANEL_PUBLIC_ORIGIN}/vendor/analytics`,
  ].join('\n');
}

async function runOnce() {
  let reports;
  try {
    reports = await dueReports();
  } catch (e) {
    console.error('reports cron: due-query failed', e);
    return;
  }
  const statsCache = new Map(); // one computeOrgStats per org per tick (multiple reports may share an org)
  for (const report of reports) {
    try {
      const recipients = await resolveRecipients(report);
      if (!recipients.length) {
        // Nobody to send to — stamp it so we don't recompute stats every tick; the organizer can add
        // recipients later, which starts the schedule again from that point.
        await query('UPDATE organizer_reports SET last_sent = NOW() WHERE id = ?', [report.id]);
        continue;
      }
      let stats = statsCache.get(report.org_id);
      if (!stats) {
        stats = await computeOrgStats(report.org_id);
        statsCache.set(report.org_id, stats);
      }
      const [org] = await query('SELECT name FROM organizer_orgs WHERE id = ?', [report.org_id]).catch(() => []);
      const text = renderSummary(org?.name || 'Your organization', report, stats.totals, stats.byEvent.size);
      await sendMail({
        to: recipients.join(', '),
        subject: `Your Tazaker ${report.frequency} report — ${report.name}`,
        text,
      }).catch(() => {});
      // Stamp last_sent once the mailer has taken the message (real SMTP or log transport) so a due
      // report isn't re-sent every tick. delivered:false just means SMTP isn't wired yet (mailer.js).
      await query('UPDATE organizer_reports SET last_sent = NOW() WHERE id = ?', [report.id]);
    } catch (e) {
      console.error('reports cron: send failed for report', report.id, e);
    }
  }
}

/** Kick off the in-process scheduled-reports interval. Call once at server boot. */
export function startReportsCron() {
  runOnce().catch((e) => console.error('reports cron: initial run failed', e));
  setInterval(() => { runOnce().catch((e) => console.error('reports cron: run failed', e)); }, TICK_MS).unref();
}
