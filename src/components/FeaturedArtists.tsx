import { Link } from "@/components/RouterLink";
import { useState } from "react";
import { RasterWebpPicture } from "@/components/OptimizedImg";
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

/** IDs match `server/src/seed.js` so `/artists/:id` resolves (API looks up by `id`, not slug). */
const artists: Artist[] = [
  { id: "a5", name: "Keine Music", image: "/media/marketing/featured-artists/KeineMusic01.jpg", label: "Keine Music", tier: "gold", verified: true },
  { id: "a17", name: "Anyma", image: "/media/marketing/featured-artists/anyma01.jpg", label: "Anyma", tier: "platinum", verified: true },
  { id: "a28", name: "Hugel", image: "/media/marketing/featured-artists/hugelThug01.jpg", label: "Hugel", tier: "gold", verified: true },
  { id: "a44", name: "Peggy Gou", image: "/media/marketing/featured-artists/peggyGou01.jpg", label: "Peggy Gou", tier: "platinum", verified: true },
  { id: "a54", name: "Tiësto", image: "/media/marketing/featured-artists/tiesto01.jpg", label: "Tiësto", tier: "platinum", verified: false },
];

const tierBadge = (tier: Tier) => {
  if (!tier) return null;
  const configs = {
    platinum: { emoji: "🥇", cls: "platinum-shimmer", label: "Platinum" },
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
  const showLessVisible = isMobile && artists.length > MOBILE_INITIAL_COUNT && mobileExpanded;

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center">
      <h2 className="font-heading text-[18px] sm:text-[20px] md:text-[22px] text-white mb-6 md:mb-8">
        {t("section.popularArtists")}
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
              <RasterWebpPicture
                src={artist.image}
                alt={artist.name}
                sizes="(max-width: 640px) 45vw, 200px"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-end p-3 sm:p-4 pb-1.5 sm:pb-2 z-10">
                <p className="text-white font-semibold text-[14px] sm:text-[15px] text-center">{artist.name}</p>
                <div className="flex flex-col items-center gap-[1.5px] mt-auto pt-1">
                  <p className="text-zinc-400 text-[12px] sm:text-[13px] font-light text-center">{artist.label}</p>
                  {tierBadge(artist.tier)}
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
      {(hasMore || showLessVisible) && (
        <div className="mt-6 md:mt-0">
          <button
            type="button"
            onClick={() => setMobileExpanded(showLessVisible ? false : true)}
            className="px-6 py-3 rounded-full text-sm font-medium text-[#f5f0e6] shadow-md hover:opacity-95 hover:shadow-lg transition-all duration-300"
            style={{
              background: "linear-gradient(135deg, hsl(5, 55%, 18%) 0%, hsl(8, 50%, 25%) 30%, hsl(10, 55%, 35%) 60%, hsl(10, 65%, 48%) 100%)",
            }}
          >
            {showLessVisible ? t("common.showLess") : t("common.showMore")}
          </button>
        </div>
      )}
    </div>
  );
};
