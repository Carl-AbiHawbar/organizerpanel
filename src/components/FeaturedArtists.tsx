import { Link } from "react-router-dom";
import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useIsMobile } from "@/hooks/use-mobile";

type Tier = "gold" | "silver" | "platinum" | null;

interface Artist {
  id: string;
  name: string;
  image: string;
  label: string;
  tier: Tier;
  verified: boolean;
}

const artists: Artist[] = [
  { id: "1", name: "Kettama", image: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400", label: "Nü Androids", tier: "gold", verified: true },
  { id: "2", name: "Sara Landry", image: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=400", label: "Brunch Electronik", tier: "silver", verified: true },
  { id: "3", name: "Black Coffee", image: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=400", label: "Fashion Week", tier: "platinum", verified: true },
  { id: "4", name: "Mind Against", image: "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=400", label: "Sunday Love", tier: "gold", verified: true },
  { id: "5", name: "WhoMadeWho", image: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=400", label: "The Spotlight", tier: "silver", verified: false },
];

const tierBadge = (tier: Tier) => {
  if (!tier) return null;
  const configs = {
    platinum: { emoji: "🏆", cls: "platinum-shimmer", label: "Platinum" },
    gold: { emoji: "🥇", cls: "gold-shimmer", label: "Gold" },
    silver: { emoji: "🥈", cls: "silver-shimmer", label: "Silver" },
  } as const;
  const c = configs[tier];
  return (
    <span className={`text-[10px] font-semibold ${c.cls}`}>
      {c.emoji} {c.label}
    </span>
  );
};

const MOBILE_INITIAL_COUNT = 2;

export const FeaturedArtists = () => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const isMobile = useIsMobile();
  const { t } = useLanguage();

  const visibleArtists =
    isMobile && !mobileExpanded ? artists.slice(0, MOBILE_INITIAL_COUNT) : artists;
  const hasMore = isMobile && artists.length > MOBILE_INITIAL_COUNT && !mobileExpanded;

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center">
      <h2 className="font-heading text-[18px] sm:text-[20px] md:text-[22px] text-white tracking-[0.02em] mb-6 md:mb-8">
        {t("section.featuredArtists")}
      </h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-5 lg:gap-6 max-w-6xl mx-auto">
        {visibleArtists.map((artist) => (
          <Link
            key={artist.id}
            to={`/artists/${artist.id}`}
            className="group block min-w-0"
            onMouseEnter={() => setHoveredId(artist.id)}
            onMouseLeave={() => setHoveredId(null)}
          >
            <div
              className={`relative w-full aspect-[2/3] max-w-[200px] mx-auto rounded-xl sm:rounded-2xl overflow-hidden transition-all duration-500 ${
                artist.tier === "gold" && hoveredId === artist.id
                  ? "shadow-[0_0_40px_-5px_hsla(45,80%,50%,0.3)]"
                  : ""
              }`}
            >
              <div className="absolute inset-0 rounded-2xl border border-white/10 z-10 pointer-events-none" />
              <img
                src={artist.image}
                alt={artist.name}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-3 sm:p-4 z-10">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <p className="text-white font-semibold text-[14px] sm:text-[15px]">{artist.name}</p>
                  {artist.verified && (
                    <svg className="w-4 h-4 text-blue-400" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
                    </svg>
                  )}
                </div>
                {tierBadge(artist.tier)}
                <p className="text-zinc-400 text-[12px] sm:text-[13px] font-light mt-0.5">{artist.label}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
      {hasMore && (
        <div className="mt-6 md:mt-0">
          <button
            type="button"
            onClick={() => setMobileExpanded(true)}
            className="px-6 py-3 rounded-full text-sm font-medium text-[#f5f0e6] shadow-md hover:opacity-95 hover:shadow-lg transition-all duration-300"
            style={{
              background: "linear-gradient(135deg, hsl(5, 55%, 18%) 0%, hsl(8, 50%, 25%) 30%, hsl(10, 55%, 35%) 60%, hsl(10, 65%, 48%) 100%)",
            }}
          >
            {t("common.showMore")}
          </button>
        </div>
      )}
    </div>
  );
};
