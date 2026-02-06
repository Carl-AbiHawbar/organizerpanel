import { useState, useEffect, useRef } from "react";
import { Search, X, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface FullScreenSearchProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FullScreenSearch = ({ isOpen, onClose }: FullScreenSearchProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/events?search=${encodeURIComponent(searchQuery.trim())}`);
      onClose();
      setSearchQuery("");
    }
  };

  if (!isOpen) return null;

  const trendingSearches = [
    "Techno",
    "House",
    "Jazz",
    "Hip Hop",
    "Festivals",
    "Concerts",
  ];

  const popularCities = [
    { name: "Beirut", flag: "🇱🇧" },
    { name: "Paris", flag: "🇫🇷" },
    { name: "London", flag: "🇬🇧" },
    { name: "Berlin", flag: "🇩🇪" },
  ];

  return (
    <div className="fixed inset-0 z-[100] bg-[#0a0a0a] animate-fade-in">
      <div className="h-full flex flex-col">
        {/* Header */}
        <div className="flex items-center gap-4 px-4 lg:px-8 h-16 border-b border-zinc-800 animate-fade-in" style={{ animationDelay: '0.1s' }}>
          <button
            onClick={onClose}
            className="p-2 hover:bg-zinc-800 rounded-full transition-all duration-300 text-white hover:rotate-90"
            aria-label="Close search"
          >
            <X className="h-5 w-5" />
          </button>
          
          <form onSubmit={handleSearch} className="flex-1 flex items-center">
            <div className="flex-1 flex items-center gap-3 bg-zinc-800/80 rounded-full px-4 py-2.5 transition-all duration-300 focus-within:bg-zinc-700/80 focus-within:ring-2 focus-within:ring-primary/50">
              <Search className="h-4 w-4 text-zinc-500" />
              <input
                ref={inputRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search for an event, artist, organizer or city"
                className="flex-1 bg-transparent text-white text-[14px] placeholder:text-zinc-500 focus:outline-none"
              />
            </div>
            {searchQuery && (
              <button
                type="submit"
                className="ml-3 p-2.5 bg-white rounded-full text-black hover:bg-zinc-200 transition-all duration-300 hover:scale-110 animate-scale-in"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </form>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-4 lg:px-8 py-8">
          <div className="max-w-2xl mx-auto space-y-10">
            {/* Trending Searches */}
            <div className="opacity-0 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
              <h3 className="text-[13px] text-zinc-500 uppercase tracking-wide mb-4">
                Trending Searches
              </h3>
              <div className="flex flex-wrap gap-2">
                {trendingSearches.map((term, index) => (
                  <button
                    key={term}
                    onClick={() => {
                      setSearchQuery(term);
                      navigate(`/events?search=${encodeURIComponent(term)}`);
                      onClose();
                    }}
                    className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-full text-[13px] text-white transition-all duration-300 hover:scale-105 opacity-0 animate-fade-in"
                    style={{ animationDelay: `${0.3 + index * 0.05}s` }}
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>

            {/* Popular Cities */}
            <div className="opacity-0 animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
              <h3 className="text-[13px] text-zinc-500 uppercase tracking-wide mb-4">
                Popular Cities
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {popularCities.map((city, index) => (
                  <button
                    key={city.name}
                    onClick={() => {
                      navigate(`/events?city=${encodeURIComponent(city.name)}`);
                      onClose();
                    }}
                    className="flex items-center gap-3 p-4 bg-zinc-800/50 hover:bg-zinc-800 rounded-xl text-white transition-all duration-300 hover:scale-105 opacity-0 animate-fade-in"
                    style={{ animationDelay: `${0.5 + index * 0.1}s` }}
                  >
                    <span className="text-xl">{city.flag}</span>
                    <span className="text-[14px] font-medium">{city.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};