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
      <div className="relative rounded-xl overflow-hidden bg-zinc-900 transition-all duration-300 hover:scale-[1.02] hover:shadow-xl hover:shadow-black/20">
        {/* Image */}
        <div className="relative aspect-[4/3] overflow-hidden">
          <img
            src={image}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
          
          {/* Overlay on hover */}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300" />
          
          {/* Date badge - shotgun style */}
          <div className="absolute top-3 left-3 bg-black/80 backdrop-blur-sm text-white text-[11px] px-2.5 py-1 rounded-md font-medium transition-transform duration-300 group-hover:scale-105">
            {formattedDate}
          </div>
          
          {/* Heart button - shotgun style */}
          <button 
            className="absolute top-3 right-3 p-2 text-white/70 hover:text-red-500 hover:scale-110 transition-all duration-300"
            onClick={(e) => {
              e.preventDefault();
            }}
          >
            <Heart className="h-5 w-5" />
          </button>
        </div>

        {/* Info - shotgun style */}
        <div className="p-4 space-y-1.5">
          <h3 className="font-heading text-[13px] text-white leading-tight line-clamp-2 tracking-[0.02em] group-hover:text-primary transition-colors duration-300">
            {title.toUpperCase()}
          </h3>
          
          <p className="text-[13px] text-zinc-400 truncate">
            {venue} • {city}
          </p>
          
          {startingPrice > 0 && (
            <p className="text-[12px] text-zinc-500">
              From <span className="text-white font-medium">${startingPrice}</span>
            </p>
          )}
        </div>
      </div>
    </Link>
  );
};