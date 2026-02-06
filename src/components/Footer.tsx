import { Link } from "react-router-dom";
import { Facebook, Instagram, Twitter } from "lucide-react";
import tazakerIcon from "@/assets/tazaker-icon.jpeg";

export const Footer = () => {
  return (
    <footer className="bg-[#0a0a0a] border-t border-zinc-800/50 py-12">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <Link to="/" className="flex items-center gap-2 mb-4">
              <img 
                src={tazakerIcon} 
                alt="tazaker" 
                className="h-7 w-7 rounded object-cover"
              />
              <span className="font-heading text-[14px] text-white tracking-[0.15em]">
                TAZAKER
              </span>
            </Link>
            <p className="text-zinc-500 text-[13px] mb-4">
              Grab your ticket, make memories.
            </p>
            <div className="flex gap-3">
              <a href="#" className="text-zinc-500 hover:text-white transition-colors">
                <Instagram className="h-5 w-5" />
              </a>
              <a href="#" className="text-zinc-500 hover:text-white transition-colors">
                <Facebook className="h-5 w-5" />
              </a>
              <a href="#" className="text-zinc-500 hover:text-white transition-colors">
                <Twitter className="h-5 w-5" />
              </a>
            </div>
          </div>

          {/* Discover */}
          <div>
            <h4 className="text-white text-[13px] font-semibold mb-4">Discover</h4>
            <ul className="space-y-2">
              <li><Link to="/events" className="text-zinc-500 text-[13px] hover:text-white transition-colors">All events</Link></li>
              <li><Link to="/cities" className="text-zinc-500 text-[13px] hover:text-white transition-colors">Cities</Link></li>
              <li><Link to="/artists" className="text-zinc-500 text-[13px] hover:text-white transition-colors">Artists</Link></li>
            </ul>
          </div>

          {/* Organizers */}
          <div>
            <h4 className="text-white text-[13px] font-semibold mb-4">Organizers</h4>
            <ul className="space-y-2">
              <li><Link to="/vendor/auth" className="text-zinc-500 text-[13px] hover:text-white transition-colors">List my event</Link></li>
              <li><Link to="/vendor/auth" className="text-zinc-500 text-[13px] hover:text-white transition-colors">Dashboard</Link></li>
              <li><a href="#" className="text-zinc-500 text-[13px] hover:text-white transition-colors">Pricing</a></li>
            </ul>
          </div>

          {/* Help */}
          <div>
            <h4 className="text-white text-[13px] font-semibold mb-4">Help</h4>
            <ul className="space-y-2">
              <li><Link to="/help" className="text-zinc-500 text-[13px] hover:text-white transition-colors">Help Center</Link></li>
              <li><a href="#" className="text-zinc-500 text-[13px] hover:text-white transition-colors">Contact us</a></li>
              <li><Link to="/terms" className="text-zinc-500 text-[13px] hover:text-white transition-colors">Terms of Service</Link></li>
              <li><Link to="/privacy" className="text-zinc-500 text-[13px] hover:text-white transition-colors">Privacy Policy</Link></li>
            </ul>
          </div>
        </div>

        {/* Bottom */}
        <div className="mt-12 pt-6 border-t border-zinc-800/50 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-zinc-600 text-[12px]">
            © {new Date().getFullYear()} tazaker. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <span className="text-zinc-600 text-[12px]">🇱🇧 Lebanon</span>
          </div>
        </div>
      </div>
    </footer>
  );
};