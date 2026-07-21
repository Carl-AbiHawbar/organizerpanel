/** Public storefront origin for PR share links (matches server PUBLIC_SITE_ORIGIN).
 *  SEO fix batch 2026-07-17: tazaker.co is now the canonical apex domain, not stage009. */
const PUBLIC_SITE_ORIGIN = (
  import.meta.env.VITE_PUBLIC_SITE_ORIGIN ?? 'https://tazaker.co'
).replace(/\/$/, '');

export function slugifyPrName(name: string): string {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Plain storefront event URL, optionally carrying a pre-publish preview token (`?pt=`). */
export function buildStorefrontEventUrl(eventId: string, opts?: { previewToken?: string }): string {
  const u = new URL(`${PUBLIC_SITE_ORIGIN}/events/${encodeURIComponent(eventId)}`);
  if (opts?.previewToken) u.searchParams.set('pt', opts.previewToken);
  return u.toString();
}

/** Event URL: storefront + event id + PR account id + name slug (+ optional link code). */
export function buildPrEventUrl(
  eventId: string,
  accountId: string,
  accountName: string,
  linkCode?: string
): string {
  const slug = slugifyPrName(accountName);
  const u = new URL(`${PUBLIC_SITE_ORIGIN}/events/${encodeURIComponent(eventId)}`);
  u.searchParams.set('pr', accountId);
  if (slug) u.searchParams.set('prName', slug);
  if (linkCode) u.searchParams.set('prCode', linkCode);
  return u.toString();
}

/** Roadmap SEO Q467 — tags the organizer's own "Share"/"Copy public link" action with UTM
 *  params so traffic from an organizer promoting their own event on their own socials is
 *  distinguishable from other sources (separate from the commission-based PR link system
 *  above, which already tracks its own referrals via ?pr=). Campaign = event id, so each
 *  event's own reach is attributable per organizer. */
export function buildOrganizerShareUrl(publicUrl: string, eventId: string): string {
  try {
    const u = new URL(publicUrl);
    u.searchParams.set('utm_source', 'organizer');
    u.searchParams.set('utm_medium', 'social');
    u.searchParams.set('utm_campaign', eventId);
    return u.toString();
  } catch {
    return publicUrl;
  }
}
