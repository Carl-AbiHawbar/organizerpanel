import { Link } from "react-router-dom";
import { useState } from "react";

type Tier = "gold" | "silver" | "bronze" | null;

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
  { id: "3", name: "Black Coffee", image: "https://images.unsplash.com/photo-1571266028243-e4733b0f0bb0?w=400", label: "Fashion Week", tier: "gold", verified: true },
  { id: "4", name: "Mind Against", image: "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=400", label: "Sunday Love", tier: "bronze", verified: true },
  { id: "5", name: "WhoMadeWho", image: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=400", label: "The Spotlight", tier: "silver", verified: false },
];

const tierBadge = (tier: Tier) => {
  if (!tier) return null;
  const configs = {
    gold: { emoji: "🥇", class: "gold-shimmer", label: "Gold" },
    silver: { emoji: "🥈", class: "silver-shimmer", label: "Silver" },
    bronze: { emoji: "🥉", class: "bronze-shimmer", label: "Bronze" },
  };
  const c = configs[tier];
  return (
    <span className={`text-[10px] font-semibold ${c.class}`}>
      {c.emoji} {c.label}
    </span>
  );
};

export const FeaturedArtists = () => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <section className="py-12 bg-[#0a0a0a] overflow-hidden">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4">
          {artists.map((artist) => (
            <Link
              key={artist.id}
              to={`/artists/${artist.id}`}
              className="flex-shrink-0 group"
              onMouseEnter={() => setHoveredId(artist.id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              <div
                className={`relative w-[200px] h-[280px] rounded-2xl overflow-hidden transition-all duration-500 ${
                  artist.tier === "gold" && hoveredId === artist.id
                    ? "shadow-[0_0_40px_-5px_hsla(45,80%,50%,0.3)]"
                    : ""
                }`}
              >
                {/* Glass border glow */}
                <div className="absolute inset-0 rounded-2xl border border-white/10 z-10 pointer-events-none" />

                <img
                  src={artist.image}
                  alt={artist.name}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />

                <div className="absolute bottom-0 left-0 right-0 p-4 z-10">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <p className="text-white font-semibold text-[15px]">{artist.name}</p>
                    {artist.verified && (
                      <svg className="w-4 h-4 text-blue-400" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
                      </svg>
                    )}
                  </div>
                  {tierBadge(artist.tier)}
                  <p className="text-zinc-400 text-[13px] font-light mt-0.5">{artist.label}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};
