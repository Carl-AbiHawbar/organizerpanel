import { Link } from "react-router-dom";
import { Instagram, Facebook, Twitter } from "lucide-react";

export const Footer = () => {
  return (
    <footer className="bg-[#0a0a0a] border-t border-zinc-800/30 py-14">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {/* Support */}
          <div>
            <h4 className="text-white text-[13px] font-semibold mb-4">Support</h4>
            <ul className="space-y-2.5">
              <li><Link to="/help" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">Help Center</Link></li>
              <li><a href="#" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">Contact Us</a></li>
              <li><a href="#" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">Report Content</a></li>
              <li><a href="#" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">Refunds</a></li>
            </ul>
          </div>

          {/* About */}
          <div>
            <h4 className="text-white text-[13px] font-semibold mb-4">About</h4>
            <ul className="space-y-2.5">
              <li><Link to="/events" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">All events</Link></li>
              <li><Link to="/vendor/auth" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">I'm an Organizer</Link></li>
              <li><Link to="/terms" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">Terms of Service</Link></li>
              <li><Link to="/privacy" className="text-zinc-500 text-[13px] font-light hover:text-white transition-colors">Privacy Policy</Link></li>
            </ul>
          </div>

          {/* Authenticity */}
          <div>
            <h4 className="text-white text-[13px] font-semibold mb-4">Authenticity</h4>
            <ul className="space-y-2.5">
              <li className="text-zinc-500 text-[13px] font-light flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-zinc-800 flex items-center justify-center text-[10px]">V</span> Visa
              </li>
              <li className="text-zinc-500 text-[13px] font-light flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-zinc-800 flex items-center justify-center text-[10px]">M</span> Mastercard
              </li>
              <li className="text-zinc-500 text-[13px] font-light flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-zinc-800 flex items-center justify-center text-[10px]">A</span> Areeba
              </li>
              <li className="text-zinc-500 text-[13px] font-light flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-zinc-800 flex items-center justify-center text-[10px]">W</span> Whish
              </li>
            </ul>
          </div>

          {/* Socials */}
          <div>
            <h4 className="text-white text-[13px] font-semibold mb-4">Join us on our socials</h4>
            <div className="flex gap-3">
              <a href="#" className="p-2.5 rounded-full bg-white/5 border border-white/10 text-zinc-400 hover:text-white hover:bg-white/10 transition-all">
                <Instagram className="h-4 w-4" />
              </a>
              <a href="#" className="p-2.5 rounded-full bg-white/5 border border-white/10 text-zinc-400 hover:text-white hover:bg-white/10 transition-all">
                <Facebook className="h-4 w-4" />
              </a>
              <a href="#" className="p-2.5 rounded-full bg-white/5 border border-white/10 text-zinc-400 hover:text-white hover:bg-white/10 transition-all">
                <Twitter className="h-4 w-4" />
              </a>
            </div>
            <p className="text-zinc-600 text-[11px] font-light mt-4">
              © {new Date().getFullYear()} tazaker. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};
