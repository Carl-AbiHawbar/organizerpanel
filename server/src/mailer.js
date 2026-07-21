/**
 * Mailer + WhatsApp — a thin SMTP/WhatsApp seam so transactional messages are real in production yet
 * never block local dev. IDENTICAL to Tazaker-Elio/server/src/mailer.js (kept per-repo, no cross-repo
 * import). Until the env below is set, every send is a safe no-op that logs the message and resolves.
 *
 * Email env: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE("1"=implicit TLS), MAIL_FROM.
 * Delivery uses `nodemailer` when installed (`npm i` in server/). No SMTP or no nodemailer => log only.
 * WhatsApp env: WHATSAPP_API_URL, WHATSAPP_API_TOKEN (provider-agnostic body — adapt when a provider is picked).
 */
import { eventLog } from './logger.js';

export function mailerConfigured() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_PORT);
}

/**
 * Mask an email for safe logging (e.g. "jo•••@example.com"). Mirrors tazaker-admin's maskEmail so
 * the log transport never prints a full recipient address in production.
 */
function maskEmail(email) {
  const [user, domain] = String(email || '').split('@');
  if (!domain) return String(email || '');
  const head = user.length <= 2 ? user.slice(0, 1) : user.slice(0, 2);
  return `${head}${'•'.repeat(Math.max(1, user.length - head.length))}@${domain}`;
}

let transportPromise = null;

async function getTransport() {
  if (!mailerConfigured()) return null;
  if (!transportPromise) {
    transportPromise = (async () => {
      try {
        const nodemailer = await import('nodemailer');
        const create = nodemailer.createTransport || nodemailer.default?.createTransport;
        return create({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT) || 587,
          secure: process.env.SMTP_SECURE === '1' || process.env.SMTP_SECURE === 'true',
          auth:
            process.env.SMTP_USER && process.env.SMTP_PASS
              ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
              : undefined,
        });
      } catch (_) {
        console.warn(
          '[mailer] SMTP is configured but `nodemailer` is not installed. Run `npm i nodemailer` ' +
            'on the API server to enable real delivery. Falling back to logging emails.'
        );
        return null;
      }
    })();
  }
  return transportPromise;
}

export async function sendMail({ to, subject, text, html }) {
  const from = process.env.MAIL_FROM || 'Tazaker <no-reply@tazaker.co>';
  const transport = await getTransport();
  if (!transport) {
    if (process.env.NODE_ENV === 'production') {
      // Never log subject/body in production — the log transport has leaked password-reset tokens,
      // verification codes, and OTPs into journalctl. Log only a masked-recipient delivery notice.
      console.log(`[mailer] (log transport — no SMTP delivery) to=${maskEmail(to)}`);
    } else {
      console.log(
        `[mailer] (log transport — no SMTP delivery) to=${to} subject="${subject}"\n${text || html || ''}`
      );
    }
    eventLog.info({ delivered: false, to: maskEmail(to) }, 'mail_attempt');
    return { delivered: false };
  }
  await transport.sendMail({ from, to, subject, text, html });
  eventLog.info({ delivered: true, to: maskEmail(to) }, 'mail_attempt');
  return { delivered: true };
}

export function whatsappConfigured() {
  return !!(process.env.WHATSAPP_API_URL && process.env.WHATSAPP_API_TOKEN);
}

export async function sendWhatsApp({ to, message }) {
  const num = String(to || '').replace(/[^\d+]/g, '');
  if (!num) return { delivered: false };
  if (!whatsappConfigured()) {
    console.log(`[whatsapp] (log transport — not configured) to=${num}\n${message || ''}`);
    return { delivered: false };
  }
  try {
    const res = await fetch(process.env.WHATSAPP_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.WHATSAPP_API_TOKEN}` },
      body: JSON.stringify({ to: num, type: 'text', text: { body: String(message || '') } }),
    });
    if (!res.ok) { console.warn('[whatsapp] send failed', res.status); return { delivered: false }; }
    return { delivered: true };
  } catch (e) {
    console.warn('[whatsapp] send error', e?.message || e);
    return { delivered: false };
  }
}
