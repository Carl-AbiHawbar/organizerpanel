import React from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import "./FooterReplica.css";

/** Emblem on the top edge of the footer, centered. */
const LOGO_SRC = "/footer-emblem/blurry-emblem.png";

/**
 * Decorative contour/topographic lines — very low opacity, left and right.
 * Inline SVG so we can keep one file; paths are subtle curves.
 */
function DecorativeLines() {
  return (
    <div className="footer-replica-lines" aria-hidden>
      <svg viewBox="0 0 1440 340" preserveAspectRatio="none">
        {/* Left half: organic contour curves */}
        <path d="M 0 120 Q 180 100 320 140 T 520 180 T 680 220" />
        <path d="M 0 180 Q 160 160 300 200 T 500 250 T 660 280" />
        <path d="M 40 80 Q 200 60 380 100 T 580 150" />
        <path d="M 0 260 Q 220 240 400 270 T 600 310" />
        <path d="M 80 40 Q 260 20 440 70 T 620 120" />
        {/* Right half: long diagonal/curved strokes */}
        <path d="M 720 60 Q 900 80 1100 100 T 1440 140" />
        <path d="M 800 140 Q 1000 160 1200 180 T 1440 220" />
        <path d="M 760 200 Q 960 220 1160 240 T 1440 280" />
        <path d="M 880 280 L 1440 260" />
        <path d="M 920 320 L 1320 300" />
      </svg>
    </div>
  );
}

export function FooterReplica() {
  const { t } = useLanguage();
  return (
    <footer className="footer-replica" role="contentinfo">
      <div className="footer-replica-block">
        <DecorativeLines />

        {/* Emblem: centered on the top edge of the footer */}
        <div className="footer-replica-logo-wrap">
          <Link to="/" aria-label="tazaker home">
            <img src={LOGO_SRC} alt="tazaker" />
          </Link>
        </div>

        <div className="footer-replica-inner">
          {/* Support, About, Authenticity + Join us on our socials */}
          <div className="footer-replica-bottom-row">
            <div className="footer-replica-columns">
              {/* Support */}
              <div className="footer-replica-col">
                <h3 className="footer-replica-heading">{t("footer.support").toUpperCase()}</h3>
                <ul className="footer-replica-list">
                  <li><Link to="/help" className="footer-replica-link">Help Center</Link></li>
                  <li><a href="#" className="footer-replica-link">Contact Us</a></li>
                  <li><a href="#" className="footer-replica-link">Report Content</a></li>
                  <li><a href="#" className="footer-replica-link">Refunds</a></li>
                </ul>
              </div>
              {/* About */}
              <div className="footer-replica-col">
                <h3 className="footer-replica-heading">{t("footer.about").toUpperCase()}</h3>
                <ul className="footer-replica-list">
                  <li><a href="#" className="footer-replica-link">Our Story</a></li>
                  <li><Link to="/terms" className="footer-replica-link">Terms of Service</Link></li>
                  <li><Link to="/privacy" className="footer-replica-link">Privacy Policy</Link></li>
                  <li><Link to="/vendor/auth" className="footer-replica-link">{t("nav.imAnOrganizer")}</Link></li>
                </ul>
              </div>
              {/* Authenticity */}
              <div className="footer-replica-col">
                <h3 className="footer-replica-heading">{t("footer.authenticity").toUpperCase()}</h3>
                <div className="footer-replica-badges-row">
                  <span className="footer-replica-badge">VISA</span>
                  <span className="footer-replica-badge">MC</span>
                </div>
                <div className="footer-replica-badges-row">
                  <span className="footer-replica-badge">Areeba</span>
                  <span className="footer-replica-badge">Malik's Wish</span>
                  <span className="footer-replica-badge">Whish</span>
                </div>
                <p className="footer-replica-authenticity-text">
                  {t("footer.secureTransactions")} · {t("footer.authenticTickets")}
                </p>
              </div>
            </div>
            {/* Join us on our socials */}
            <div className="footer-replica-socials-block">
              <span className="footer-replica-socials-label">{t("footer.joinSocials").toUpperCase()}</span>
              <div className="footer-replica-social-icons">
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
            {/* Policy: three small squares — desktop: absolute bottom-right; mobile: right of Authenticity */}
            <div className="footer-replica-policy-wrap">
              <Link to="/terms" className="footer-replica-policy-square">Cookies policy</Link>
              <Link to="/privacy" className="footer-replica-policy-square">Privacy policy</Link>
              <span className="footer-replica-policy-square footer-replica-policy-square--text">©{new Date().getFullYear()}</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default FooterReplica;
