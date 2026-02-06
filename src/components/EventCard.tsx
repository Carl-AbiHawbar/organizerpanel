import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { format } from "date-fns";

interface EventCardProps {
  id: string;
  title: string;
  image: string;
  date: string;
  venue: string;
  city: string;
  startingPrice: number;
  organizer?: string;
}

export const EventCard = ({
  id,
  title,
  image,
  date,
  venue,
  city,
  startingPrice,
}: EventCardProps) => {
  const formattedDate = format(new Date(date), "EEE d MMM").toLowerCase();

  return (
    <Link to={`/events/${id}`} className="block group">
      <div className="relative rounded-xl overflow-hidden bg-zinc-900 transition-transform duration-300 hover:scale-[1.02]">
        {/* Image */}
        <div className="relative aspect-[4/3] overflow-hidden">
          <img
            src={image}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
          
          {/* Date badge */}
          <div className="absolute top-3 left-3 bg-black/80 text-white text-[11px] px-2.5 py-1 rounded-md font-medium">
            {formattedDate}
          </div>
          
          {/* Heart button */}
          <button 
            className="absolute top-3 right-3 p-2 text-white/60 hover:text-white transition-colors"
            onClick={(e) => {
              e.preventDefault();
            }}
          >
            <Heart className="h-5 w-5" />
          </button>
        </div>

        {/* Info */}
        <div className="p-4 space-y-1">
          <h3 className="font-heading text-[13px] text-white leading-tight line-clamp-2 tracking-[0.02em]">
            {title.toUpperCase()}
          </h3>
          
          <p className="text-[13px] text-zinc-400 truncate">
            {venue} • {city}
          </p>
          
          {startingPrice > 0 && (
            <p className="text-[12px] text-zinc-500">
              From <span className="text-white">${startingPrice}</span>
            </p>
          )}
        </div>
      </div>
    </Link>
  );
};