/*
 * Two-factor primitives — RFC 6238 (TOTP) + RFC 4648 (base32), zero deps.
 *
 * Used for the organizer panel's authenticator-app 2FA: we generate a base32
 * secret, hand the user an otpauth:// URI (rendered as a QR in the panel), and
 * verify the 6-digit codes their app produces. Email 2FA reuses generateOtpCode.
 */
import crypto from 'crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;
const DIGITS = 6;

/** New 20-byte (160-bit) secret, base32-encoded — the strength most apps expect. */
export function generateBase32Secret(bytes = 20) {
  return base32Encode(crypto.randomBytes(bytes));
}

function base32Encode(buf) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (let i = 0; i < buf.length; i++) {
    value = (value << 8) | buf[i];
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(str) {
  const clean = String(str).toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** HOTP (RFC 4226) — one code for an explicit counter. */
function hotp(secretBuf, counter) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', secretBuf).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 10 ** DIGITS).padStart(DIGITS, '0');
}

/** Current TOTP code for a base32 secret. */
export function totp(secret, now = Date.now()) {
  const counter = Math.floor(now / 1000 / STEP_SECONDS);
  return hotp(base32Decode(secret), counter);
}

/**
 * Verify a user-entered code against a secret, allowing ±`window` steps of
 * clock skew (default ±1 → tolerates ~30s drift either way).
 */
export function verifyTotp(secret, token, { window = 1, now = Date.now() } = {}) {
  const tok = String(token ?? '').trim();
  if (!/^\d{6}$/.test(tok)) return false;
  const secretBuf = base32Decode(secret);
  const counter = Math.floor(now / 1000 / STEP_SECONDS);
  for (let i = -window; i <= window; i++) {
    if (hotp(secretBuf, counter + i) === tok) return true;
  }
  return false;
}

/** otpauth:// URI an authenticator app scans (QR) or accepts via manual key. */
export function otpauthUri({ secret, label, issuer }) {
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: String(DIGITS),
    period: String(STEP_SECONDS),
  });
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(label)}?${params.toString()}`;
}

/** Random 6-digit numeric code for the email-OTP method. */
export function generateOtpCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(DIGITS, '0');
}
