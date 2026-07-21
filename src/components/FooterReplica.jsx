import React from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import "./FooterReplica.css";

/** Buyer-site origin — all /media/ assets and internal links point here.
 *  SEO fix batch 2026-07-17: tazaker.co is now the canonical apex domain, not stage009. */
const TZK = "https://tazaker.co";

/** Emblem on the top edge of the footer, centered. */
const LOGO_SRC = `${TZK}/media/brand/footer-emblem/TAZAKER_Logo-03-emblem-red-widgetBlurred.png`;

/** Desktop: melodic pattern — lines curving into each other, peaks meeting troughs (mobile unchanged). */
function DecorativeLinesDesktop() {
  return (
    <div className="footer-replica-lines-desktop" aria-hidden>
      <svg viewBox="0 0 1440 340" preserveAspectRatio="none">
        <path d="M 0 140 Q 360 90 720 140 Q 1080 190 1440 140" />
        <path d="M 0 200 Q 360 250 720 200 Q 1080 150 1440 200" />
        <path d="M 0 260 Q 360 210 720 260 Q 1080 310 1440 260" />
        <path d="M 0 80 Q 360 130 720 80 Q 1080 30 1440 80" />
        <path d="M 0 320 Q 360 270 720 320 Q 1080 300 1440 320" />
      </svg>
    </div>
  );
}

/** Mobile: fewer lines, random placement, longer wavy strokes. */
function DecorativeLinesMobile() {
  return (
    <div className="footer-replica-lines-mobile" aria-hidden>
      <svg viewBox="0 0 1440 340" preserveAspectRatio="none">
        <path d="M 0 85 Q 120 55 280 90 T 480 110 T 720 95 T 960 108 T 1200 88 T 1440 102" />
        <path d="M 0 280 Q 200 255 400 278 Q 600 300 800 272 Q 1000 248 1200 268 Q 1320 282 1440 270" />
        <path d="M 0 60 Q 240 85 480 65 Q 720 48 960 72 Q 1200 95 1440 78" />
        <path d="M 0 195 C 280 172 560 208 840 185 C 1120 162 1280 198 1440 182" />
        <path d="M 0 250 Q 360 228 720 252 Q 1080 275 1440 248" />
      </svg>
    </div>
  );
}

function DecorativeLines() {
  return (
    <div className="footer-replica-lines">
      <DecorativeLinesDesktop />
      <DecorativeLinesMobile />
    </div>
  );
}

/**
 * @param {{ logoSrc?: string }} [props]
 */
export function FooterReplica({ logoSrc } = {}) {
  const { t } = useLanguage();
  return (
    <footer id="site-footer" className="footer-replica" role="contentinfo">
      <div className="footer-replica-block">
        <DecorativeLines />

        {/* Emblem: centered on the top edge of the footer; narrow hit target so mis-taps don't go home */}
        <div className="footer-replica-logo-wrap">
          <img
            src={logoSrc || LOGO_SRC}
            alt="tazaker"
            className="footer-replica-logo-img"
            draggable={false}
          />
          <a
            href={TZK}
            className="footer-replica-logo-link"
            aria-label="tazaker home"
          />
        </div>

        {/* I'm an Organizer: top left of footer */}
        <div className="footer-replica-organizer-top">
          <a href={`${TZK}/iamorganizer`} target="_blank" rel="noopener noreferrer" className="footer-replica-link footer-replica-organizer-link">{t("nav.imAnOrganizer").toUpperCase()}</a>
        </div>

        <div className="footer-replica-inner">
          {/* Support, About, Authenticity + Join us on our socials */}
          <div className="footer-replica-bottom-row">
            {/* Mobile only: I'm an Organizer on the right side of footer (grid column 2, row 1) */}
            <div className="footer-replica-organizer-right">
              <a href={`${TZK}/iamorganizer`} target="_blank" rel="noopener noreferrer" className="footer-replica-link footer-replica-organizer-link">{t("nav.imAnOrganizer").toUpperCase()}</a>
            </div>
            <div className="footer-replica-columns">
              {/* Support */}
              <div className="footer-replica-col">
                <h3 className="footer-replica-heading">{t("footer.support").toUpperCase()}</h3>
                <ul className="footer-replica-list">
                  <li><a href={`${TZK}/help`} className="footer-replica-link">{t("footer.helpCenter")}</a></li>
                  <li><a href={`${TZK}/contact`} className="footer-replica-link">{t("footer.contactUs")}</a></li>
                  <li><a href={`${TZK}/report-content`} className="footer-replica-link">{t("footer.reportContent")}</a></li>
                  <li><a href={`${TZK}/refunds`} className="footer-replica-link">{t("footer.refunds")}</a></li>
                </ul>
              </div>
              {/* About */}
              <div className="footer-replica-col">
                <h3 className="footer-replica-heading">{t("footer.about").toUpperCase()}</h3>
                <ul className="footer-replica-list">
                  <li><a href={`${TZK}/our-story`} className="footer-replica-link">{t("footer.ourStory")}</a></li>
                  <li><a href={`${TZK}/how-it-works`} className="footer-replica-link">{t("footer.howItWorks")}</a></li>
                  <li><a href={`${TZK}/terms`} className="footer-replica-link">{t("footer.termsOfService")}</a></li>
                </ul>
              </div>
              {/* Authenticity */}
              <div className="footer-replica-col">
                <h3 className="footer-replica-heading">{t("footer.authenticity").toUpperCase()}</h3>
                <div className="footer-replica-authenticity-visa">
                  <span className="footer-replica-visa-standalone" aria-label="Visa">
                    <img src={`${TZK}/media/payment/visa.svg`} alt="" className="footer-replica-payment-mark-img footer-replica-payment-mark-img--visa" width="88" height="52" decoding="async" />
                  </span>
                  <span className="footer-replica-mc-standalone" aria-label="Mastercard">
                    <img src={`${TZK}/media/payment/mastercard.svg`} alt="" className="footer-replica-payment-mark-img footer-replica-payment-mark-img--mastercard" width="38" height="22" decoding="async" />
                  </span>
                </div>
                <div className="footer-replica-authenticity-partner-logos">
                  <span className="footer-replica-maliks-standalone" aria-label="Malik's Wish">
                    <img src={`${TZK}/media/payment/maliks.png`} alt="" className="footer-replica-payment-mark-img footer-replica-payment-mark-img--maliks" width="104" height="36" decoding="async" />
                  </span>
                  <span className="footer-replica-whish-standalone" aria-label="Whish">
                    <img src={`${TZK}/media/payment/whish.png`} alt="" className="footer-replica-payment-mark-img footer-replica-payment-mark-img--whish" width="96" height="48" decoding="async" />
                  </span>
                </div>
                <p className="footer-replica-authenticity-text">
                  {t("footer.secureTransactions")} · {t("footer.authenticTickets")} · {t("footer.tazakerSal")}
                </p>
              </div>
            </div>
            {/* Year: plain text, right end; on mobile, policy links sit next to it */}
            <div className="footer-replica-year-row">
              <div className="footer-replica-policy-links-inline">
                <a href={`${TZK}/cookies`} className="footer-replica-link">{t("footer.cookiesPolicy")}</a>
                <a href={`${TZK}/privacy`} className="footer-replica-link">{t("footer.privacyPolicy")}</a>
              </div>
              <span className="footer-replica-year-text" aria-hidden="true">©{new Date().getFullYear()}</span>
            </div>
            {/* Join us on our socials */}
            <div className="footer-replica-socials-block">
              <span className="footer-replica-socials-label">{t("footer.joinSocials").toUpperCase()}</span>
              <div className="footer-replica-social-icons">
                <a href="#" className="footer-replica-social-icon" aria-label="LinkedIn">
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-13h4" />
                    <rect x="2" y="9" width="4" height="12" />
                    <circle cx="4" cy="4" r="2" />
                  </svg>
                </a>
                <a href="#" className="footer-replica-social-icon" aria-label="Instagram">
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="2" width="20" height="20" rx="5" />
                    <circle cx="12" cy="12" r="5" />
                    <circle cx="17.5" cy="6.5" r="1.5" fill="currentColor" stroke="none" />
                  </svg>
                </a>
                <a href="#" className="footer-replica-social-icon" aria-label="TikTok">
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1 0-5.78c.27 0 .54.04.79.1V9a6.33 6.33 0 1 0 5.49 6.28V9.74a8.16 8.16 0 0 0 3.82.95V7.3a4.85 4.85 0 0 1-1-.61z" />
                  </svg>
                </a>
                <a href="#" className="footer-replica-social-icon" aria-label="X">
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>
              </div>
            </div>
            {/* I'm an Organizer: desktop = directly above the bottom-right year box (mobile uses organizer-right above) */}
            <div className="footer-replica-organizer-policy">
              <a href={`${TZK}/iamorganizer`} target="_blank" rel="noopener noreferrer" className="footer-replica-link footer-replica-organizer-link">{t("nav.imAnOrganizer").toUpperCase()}</a>
            </div>
            {/* Policy: desktop = absolute bottom-right (Cookies, Privacy, Year in creamy box); mobile = links are inside year-row */}
            <div className="footer-replica-policy-wrap">
              <div className="footer-replica-policy-links footer-replica-policy-links-desktop">
                <a href={`${TZK}/cookies`} className="footer-replica-policy-square">{t("footer.cookiesPolicy")}</a>
                <a href={`${TZK}/privacy`} className="footer-replica-policy-square">{t("footer.privacyPolicy")}</a>
              </div>
              <span className="footer-replica-policy-square footer-replica-policy-square--text footer-replica-policy-year-desktop">©{new Date().getFullYear()}</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default FooterReplica;
