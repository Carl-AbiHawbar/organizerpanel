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

    const restoreBodyScroll = () => {
      document.body.style.overflow = "";
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";
      window.addEventListener("pageshow", restoreBodyScroll);
      document.addEventListener("visibilitychange", restoreBodyScroll);
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
      window.removeEventListener("pageshow", restoreBodyScroll);
      document.removeEventListener("visibilitychange", restoreBodyScroll);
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

  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      requestAnimationFrame(() => setVisible(true));
    } else {
      setVisible(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const trendingSearches = ["Techno", "House", "Jazz", "Hip Hop", "Festivals"];

  const popularCities = [
    { name: "Beirut", flag: "🇱🇧" },
    { name: "Paris", flag: "🇫🇷" },
    { name: "London", flag: "🇬🇧" },
    { name: "Berlin", flag: "🇩🇪" },
  ];

  return (
    <div
      className="fixed inset-0 z-[100] transition-opacity duration-300 ease-out"
      style={{
        opacity: visible ? 1 : 0,
        background: "rgba(10, 10, 10, 0.92)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
      }}
      onClick={onClose}
    >
      <div
        className="h-full flex flex-col max-w-4xl mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-4 px-4 lg:px-8 h-14 border-b border-zinc-800/50">
          <button
            onClick={onClose}
            className="p-2 text-white hover:bg-zinc-800 rounded-full transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
          
          <form onSubmit={handleSearch} className="flex-1 flex items-center">
            <div className="flex-1 flex items-center gap-3 bg-[#27272a] rounded-full px-4 py-2">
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
                className="ml-3 p-2 bg-white rounded-full text-black hover:bg-zinc-200 transition-colors"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </form>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-4 lg:px-8 py-8">
          <div className="max-w-xl mx-auto space-y-8">
            {/* Trending */}
            <div>
              <h3 className="text-zinc-500 text-[12px] uppercase tracking-wide mb-3">
                Trending Searches
              </h3>
              <div className="flex flex-wrap gap-2">
                {trendingSearches.map((term) => (
                  <button
                    key={term}
                    onClick={() => {
                      navigate(`/events?search=${encodeURIComponent(term)}`);
                      onClose();
                    }}
                    className="px-4 py-2 bg-[#27272a] hover:bg-[#3f3f46] rounded-full text-[13px] text-white transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>

            {/* Cities */}
            <div>
              <h3 className="text-zinc-500 text-[12px] uppercase tracking-wide mb-3">
                Popular Cities
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {popularCities.map((city) => (
                  <button
                    key={city.name}
                    onClick={() => {
                      navigate(`/events?city=${encodeURIComponent(city.name)}`);
                      onClose();
                    }}
                    className="flex items-center gap-3 p-4 bg-[#18181b] hover:bg-[#27272a] rounded-xl text-white transition-colors"
                  >
                    <span className="text-xl">{city.flag}</span>
                    <span className="text-[14px]">{city.name}</span>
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