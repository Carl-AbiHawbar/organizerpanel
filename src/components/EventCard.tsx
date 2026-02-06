import { Link } from "react-router-dom";
import { Calendar, MapPin, Heart } from "lucide-react";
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
  organizer,
}: EventCardProps) => {
  const formattedDate = format(new Date(date), "EEE d MMM");

  return (
    <Link to={`/events/${id}`} className="block group">
      <div className="relative rounded-xl overflow-hidden bg-zinc-900 hover:bg-zinc-800 transition-all duration-300">
        {/* Image */}
        <div className="relative aspect-[4/3] overflow-hidden">
          <img
            src={image}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          
          {/* Date badge - Shotgun style */}
          <div className="absolute top-3 left-3 bg-black/70 backdrop-blur-sm text-white text-xs font-medium px-2.5 py-1 rounded-full">
            {formattedDate}
          </div>
          
          {/* Heart button */}
          <button 
            className="absolute top-3 right-3 p-2 bg-black/50 backdrop-blur-sm rounded-full text-white/70 hover:text-white hover:bg-black/70 transition-colors"
            onClick={(e) => {
              e.preventDefault();
              // Handle favorite
            }}
          >
            <Heart className="h-4 w-4" />
          </button>
          
          {/* Gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
          
          {/* Title overlay - Shotgun style */}
          <div className="absolute bottom-3 left-3 right-3">
            <h3 className="font-heading text-white text-lg leading-tight line-clamp-2">
              {title.toUpperCase()}
            </h3>
          </div>
        </div>

        {/* Info section */}
        <div className="p-3 space-y-1">
          <div className="flex items-center gap-2 text-sm text-white/60">
            <MapPin className="h-3.5 w-3.5" />
            <span className="truncate">{venue}, {city}</span>
          </div>
          
          {startingPrice > 0 && (
            <p className="text-sm text-white/40">
              From <span className="text-white font-medium">${startingPrice}</span>
            </p>
          )}
        </div>
      </div>
    </Link>
  );
};