import { Link } from "react-router-dom";
import { MapPin, Heart } from "lucide-react";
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
      <div className="relative rounded-lg overflow-hidden bg-zinc-900/50">
        {/* Image */}
        <div className="relative aspect-[16/10] overflow-hidden">
          <img
            src={image}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          
          {/* Date badge - shotgun style */}
          <div className="absolute top-2 left-2 bg-zinc-900/90 backdrop-blur-sm text-white text-xs px-2 py-1 rounded">
            {formattedDate}
          </div>
          
          {/* Heart button - shotgun style */}
          <button 
            className="absolute top-2 right-2 p-1.5 bg-zinc-900/50 backdrop-blur-sm rounded text-white/60 hover:text-white hover:bg-zinc-900/80 transition-colors"
            onClick={(e) => {
              e.preventDefault();
            }}
          >
            <Heart className="h-4 w-4" />
          </button>
        </div>

        {/* Info - shotgun style */}
        <div className="p-3 space-y-1">
          <h3 className="font-heading text-sm text-white leading-tight line-clamp-2 tracking-wide">
            {title.toUpperCase()}
          </h3>
          
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <MapPin className="h-3 w-3" />
            <span className="truncate">{venue}</span>
          </div>
          
          {startingPrice > 0 && (
            <p className="text-xs text-zinc-500">
              From <span className="text-white">${startingPrice}</span>
            </p>
          )}
        </div>
      </div>
    </Link>
  );
};