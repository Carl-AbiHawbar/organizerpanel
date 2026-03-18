import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { format } from "date-fns";
import { getEventImage } from "@/config/media";

interface EventCardProps {
  id: string;
  title: string;
  image: string;
  date: string;
  venue: string;
  city: string;
  startingPrice: number;
  organizer?: string;
  /** Compact circular style for Organizers page */
  variant?: "default" | "compactCircle";
}

export const EventCard = ({
  id,
  title,
  image,
  date,
  venue,
  city,
  startingPrice,
  variant = "default",
}: EventCardProps) => {
  const formattedDate = format(new Date(date), "EEE d MMM").toLowerCase();
  const imageSrc = getEventImage(image);

  if (variant === "compactCircle") {
    return (
      <Link to={`/events/${id}`} className="block group text-center">
        <div className="relative w-20 h-20 sm:w-24 sm:h-24 mx-auto rounded-full overflow-hidden ring-2 ring-white/10 group-hover:ring-primary transition-all duration-300 group-hover:scale-105">
          <img
            src={imageSrc}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
        </div>
        <h3 className="font-heading text-[10px] sm:text-[11px] text-white leading-tight line-clamp-2 mt-2 tracking-[0.02em]">
          {title.toUpperCase()}
        </h3>
        <p className="text-[9px] sm:text-[10px] text-zinc-500 font-light truncate mt-0.5">
          {venue} • {city}
        </p>
      </Link>
    );
  }

  return (
    <Link to={`/events/${id}`} className="block group">
      <div className="relative rounded-xl overflow-hidden glass-card border border-white/10 hover:border-primary transition-all duration-500 hover:scale-[1.02] hover:shadow-[0_0_30px_-5px_hsla(354,85%,55%,0.15)]">
        {/* Image */}
        <div className="relative aspect-[4/3] overflow-hidden">
          <img
            src={imageSrc}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
          />

          {/* Date badge - glass */}
          <div className="absolute top-3 left-3 bg-black/40 backdrop-blur-xl border border-white/10 text-white text-[11px] px-2.5 py-1 rounded-md font-light">
            {formattedDate}
          </div>

          {/* Heart button */}
          <button
            className="absolute top-3 right-3 p-2 text-white/50 hover:text-white transition-colors"
            onClick={(e) => {
              e.preventDefault();
            }}
          >
            <Heart className="h-5 w-5" />
          </button>

          {/* Bottom gradient */}
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent" />
        </div>

        {/* Info */}
        <div className="p-4 space-y-1">
          <h3 className="font-heading text-[13px] text-white leading-tight line-clamp-2 tracking-[0.02em]">
            {title.toUpperCase()}
          </h3>

          <p className="text-[13px] text-zinc-400 font-light truncate">
            {venue} • {city}
          </p>

          {startingPrice > 0 && (
            <p className="text-[12px] text-zinc-500 font-light">
              From <span className="text-white font-normal">${startingPrice}</span>
            </p>
          )}
        </div>
      </div>
    </Link>
  );
};
