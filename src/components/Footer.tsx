import { Link } from "react-router-dom";
import { Facebook, Twitter, Instagram, Youtube, Shield, CreditCard, Smartphone } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import tazakerIcon from "@/assets/tazaker-icon.jpeg";

export const Footer = () => {
  const { t } = useLanguage();

  const supportLinks = [
    { label: "Help Center", href: "/help" },
    { label: "Contact Us", href: "/contact" },
    { label: "Report Content", href: "/report" },
    { label: "Refund Policy", href: "/refunds" },
  ];

  const aboutLinks = [
    { label: "About Us", href: "/about" },
    { label: "How it Works", href: "/how-it-works" },
    { label: "Careers", href: "/careers" },
    { label: "Press", href: "/press" },
    { label: "Terms of Service", href: "/terms" },
    { label: "Privacy Policy", href: "/privacy" },
  ];

  const authenticityLinks = [
    { label: "Ticket Authenticity", href: "/authenticity" },
    { label: "Buyer Protection", href: "/buyer-protection" },
    { label: "Secure Payments", href: "/secure-payments" },
  ];

  return (
    <footer className="bg-black text-white">
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand & Socials */}
          <div className="space-y-6">
            <Link to="/" className="flex items-center gap-2">
              <img 
                src={tazakerIcon} 
                alt="tazaker" 
                className="h-8 w-8 rounded-lg object-cover"
              />
              <span className="font-heading text-xl">TAZAKER</span>
            </Link>
            <p className="text-sm text-white/60">
              {t("footer.description")}
            </p>
            
            {/* Social Links */}
            <div>
              <p className="text-sm font-semibold mb-3">{t("footer.joinSocials")}</p>
              <div className="flex items-center gap-4">
                <a href="#" className="text-white/60 hover:text-white transition-colors" aria-label="Facebook">
                  <Facebook className="h-5 w-5" />
                </a>
                <a href="#" className="text-white/60 hover:text-white transition-colors" aria-label="Twitter">
                  <Twitter className="h-5 w-5" />
                </a>
                <a href="#" className="text-white/60 hover:text-white transition-colors" aria-label="Instagram">
                  <Instagram className="h-5 w-5" />
                </a>
                <a href="#" className="text-white/60 hover:text-white transition-colors" aria-label="YouTube">
                  <Youtube className="h-5 w-5" />
                </a>
              </div>
            </div>

            {/* Organizer CTA */}
            <Link 
              to="/vendor/auth"
              className="inline-block px-4 py-2 border border-white/30 rounded-full text-sm hover:bg-white/10 transition-colors"
            >
              {t("nav.imAnOrganizer")} →
            </Link>
          </div>

          {/* Support */}
          <div className="space-y-4">
            <h3 className="font-heading text-base tracking-wide">{t("footer.support").toUpperCase()}</h3>
            <ul className="space-y-2">
              {supportLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    className="text-sm text-white/60 hover:text-white transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* About */}
          <div className="space-y-4">
            <h3 className="font-heading text-base tracking-wide">{t("footer.about").toUpperCase()}</h3>
            <ul className="space-y-2">
              {aboutLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    className="text-sm text-white/60 hover:text-white transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Authenticity */}
          <div className="space-y-4">
            <h3 className="font-heading text-base tracking-wide">{t("footer.authenticity").toUpperCase()}</h3>
            <ul className="space-y-2">
              {authenticityLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    className="text-sm text-white/60 hover:text-white transition-colors flex items-center gap-2"
                  >
                    <Shield className="h-4 w-4 text-primary" />
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            {/* Payment Methods */}
            <div className="pt-4">
              <p className="text-sm text-white/40 mb-3">{t("footer.acceptedPayments")}</p>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 px-2 py-1 bg-white/10 rounded">
                  <CreditCard className="h-4 w-4" />
                  <span className="text-xs">Visa</span>
                </div>
                <div className="flex items-center gap-1 px-2 py-1 bg-white/10 rounded">
                  <CreditCard className="h-4 w-4" />
                  <span className="text-xs">Mastercard</span>
                </div>
                <div className="flex items-center gap-1 px-2 py-1 bg-white/10 rounded">
                  <Smartphone className="h-4 w-4" />
                  <span className="text-xs">Areeba</span>
                </div>
                <div className="flex items-center gap-1 px-2 py-1 bg-white/10 rounded">
                  <Smartphone className="h-4 w-4" />
                  <span className="text-xs">Maliks</span>
                </div>
                <div className="flex items-center gap-1 px-2 py-1 bg-white/10 rounded">
                  <Smartphone className="h-4 w-4" />
                  <span className="text-xs">Whish</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm text-white/40">
            &copy; {new Date().getFullYear()} tazaker. All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-xs text-white/40">
            <span className="flex items-center gap-1">
              <Shield className="h-4 w-4 text-green-500" />
              {t("footer.secureTransactions")}
            </span>
            <span>•</span>
            <span>{t("footer.authenticTickets")}</span>
          </div>
        </div>
      </div>
    </footer>
  );
};