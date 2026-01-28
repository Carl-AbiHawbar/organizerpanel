import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Calendar, MapPin, DollarSign } from "lucide-react";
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
  const formattedDate = format(new Date(date), "MMM dd, yyyy");

  return (
    <div className="bg-card rounded-xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 group border border-border">
      <div className="relative h-48 overflow-hidden">
        <img
          src={image}
          alt={title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
      </div>

      <div className="p-4 space-y-3">
        <h3 className="font-heading font-semibold text-lg line-clamp-2">{title}</h3>

        {organizer && (
          <p className="text-sm text-muted-foreground">by {organizer}</p>
        )}

        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4 text-primary" />
            <span>{formattedDate}</span>
          </div>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 text-primary" />
            <span>{venue}, {city}</span>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <DollarSign className="h-4 w-4 text-success" />
            <span className="font-medium text-success">From ${startingPrice}</span>
          </div>
        </div>

        <Link to={`/events/${id}`} className="block">
          <Button className="w-full bg-primary hover:bg-primary/90">
            View Event
          </Button>
        </Link>
      </div>
    </div>
  );
};
