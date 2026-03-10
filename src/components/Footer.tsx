import { Link } from "react-router-dom";
import { ImAnOrganizerLink } from "@/components/ImAnOrganizerLink";

interface FooterProps {
  /** When true, show "I'm an Organizer" link in white (e.g. on login/signup page). */
  organizerLinkLight?: boolean;
}

export const Footer = ({ organizerLinkLight = false }: FooterProps) => {
  return (
    <footer className="bg-[#0a0a0a] border-t border-zinc-800/30 py-14">
      <div className="container mx-auto px-4 lg:px-8">
        {/* Top — Emblem left, I'm an Organizer right */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 mb-12">
          <Link to="/" className="shrink-0 inline-flex items-center cursor-pointer" aria-label="tazaker home">
            <img
              src="/footer-emblem/TAZAKER_Logo-03-emblem-red-widget.png"
              alt="tazaker"
              className="h-12 sm:h-14 md:h-16 w-auto object-contain object-left pointer-events-none"
              draggable={false}
            />
          </Link>
          <ImAnOrganizerLink dark={!organizerLinkLight} forceLight={organizerLinkLight} />
        </div>

        {/* 3-Column Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 mb-12">
          {/* Support */}
          <div>
            <h4 className="text-white text-[12px] font-semibold tracking-wider uppercase mb-4">Support</h4>
            <ul className="space-y-2.5">
              <li><Link to="/help" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">Help Center</Link></li>
              <li><a href="#" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">Contact Us</a></li>
              <li><a href="#" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">Report Content</a></li>
              <li><a href="#" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">Refunds</a></li>
            </ul>
          </div>

          {/* About */}
          <div>
            <h4 className="text-white text-[12px] font-semibold tracking-wider uppercase mb-4">About</h4>
            <ul className="space-y-2.5">
              <li><a href="#" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">Our Story</a></li>
              <li><Link to="/terms" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">Terms of Service</Link></li>
              <li><Link to="/privacy" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">Privacy Policy</Link></li>
            </ul>
          </div>

          {/* Authenticity */}
          <div>
            <h4 className="text-white text-[12px] font-semibold tracking-wider uppercase mb-4">Authenticity</h4>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex gap-2">
                  <span className="flex items-center justify-center w-9 h-6 rounded bg-zinc-800 text-[10px] font-bold text-white tracking-wide">VISA</span>
                  <span className="flex items-center justify-center w-9 h-6 rounded bg-zinc-800 text-[10px] font-bold text-white tracking-wide">MC</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center h-6 px-2 rounded bg-zinc-800 text-[10px] font-medium text-zinc-400">Areeba</span>
                <span className="flex items-center justify-center h-6 px-2 rounded bg-zinc-800 text-[10px] font-medium text-zinc-400">Malik's Wish</span>
                <span className="flex items-center justify-center h-6 px-2 rounded bg-zinc-800 text-[10px] font-medium text-zinc-400">Whish</span>
              </div>
              <p className="text-zinc-600 text-[11px] font-light mt-2">
                100% Secure Transactions · Authentic Tickets Guaranteed
              </p>
            </div>
          </div>
        </div>

        {/* Right side above the line — Join us on our socials + icons */}
        <div className="flex flex-wrap items-center justify-end gap-3 sm:gap-4 pb-4">
          <span className="text-zinc-500 text-[11px] font-light tracking-wide uppercase hidden sm:inline">Join us on our socials</span>
          <div className="flex gap-2">
            <a href="#" className="p-2 rounded-full bg-white/5 border border-white/10 text-zinc-500 hover:text-white hover:bg-white/10 transition-all" aria-label="Instagram">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="2" width="20" height="20" rx="5" />
                <circle cx="12" cy="12" r="5" />
                <circle cx="17.5" cy="6.5" r="1.5" fill="currentColor" stroke="none" />
              </svg>
            </a>
            <a href="#" className="p-2 rounded-full bg-white/5 border border-white/10 text-zinc-500 hover:text-white hover:bg-white/10 transition-all" aria-label="TikTok">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1 0-5.78c.27 0 .54.04.79.1V9a6.33 6.33 0 1 0 5.49 6.28V9.74a8.16 8.16 0 0 0 3.82.95V7.3a4.85 4.85 0 0 1-1-.61z" />
              </svg>
            </a>
            <a href="#" className="p-2 rounded-full bg-white/5 border border-white/10 text-zinc-500 hover:text-white hover:bg-white/10 transition-all" aria-label="X">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
          </div>
        </div>

        {/* Footer line + copyright and Terms/Privacy below */}
        <div className="border-t border-zinc-800/30 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-zinc-600 text-[11px] font-light">
            © {new Date().getFullYear()} tazaker. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <Link to="/terms" className="text-zinc-600 text-[11px] font-light hover:text-white transition-colors">Terms</Link>
            <Link to="/privacy" className="text-zinc-600 text-[11px] font-light hover:text-white transition-colors">Privacy</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
