import { useState } from "react";
import { Link } from "@/components/RouterLink";
import { Heart, Ticket } from "lucide-react";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { OptimizedImg } from "@/components/OptimizedImg";
import { getEventImage } from "@/config/media";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import type { CSSProperties } from "react";

function isEventDateInPast(dateStr: string): boolean {
  const t = new Date(dateStr).getTime();
  if (Number.isNaN(t)) return false;
  return t < Date.now();
}

interface EventCardProps {
  id: string;
  title: string;
  image: string;
  date: string;
  venue: string;
  city: string;
  startingPrice: number;
  organizer?: string;
  /** Resolved logo path/URL (from API row or client merge); passed through {@link getEventImage}. */
  organizerAvatar?: string;
  /** Compact circular style for Organizers page */
  variant?: "default" | "compactCircle";
  /** Merged onto the default card shell (e.g. home upcoming events black frame). */
  cardClassName?: string;
  /** Merged onto the card root (e.g. explore Festivals / Concerts gradient). */
  cardStyle?: CSSProperties;
  /** When true, past event dates show “Expired” instead of the ticket button. */
  showExpiredWhenPast?: boolean;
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
  organizerAvatar,
  variant = "default",
  cardClassName,
  cardStyle,
  showExpiredWhenPast = false,
}: EventCardProps) => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [ticketActive, setTicketActive] = useState(false);
  const formattedDate = format(new Date(date), "EEE d MMM").toLowerCase();
  const isPast = showExpiredWhenPast && isEventDateInPast(date);
  const imageSrc = getEventImage(image);
  const organizerImageSrc = getEventImage(organizerAvatar);

  if (variant === "compactCircle") {
    return (
      <Link to={`/events/${id}`} className="block group text-center">
        <div className="relative w-20 h-20 sm:w-24 sm:h-24 mx-auto rounded-full overflow-hidden ring-2 ring-white/10 group-hover:ring-primary transition-all duration-300 group-hover:scale-105">
          <OptimizedImg
            src={imageSrc}
            alt={title}
            sizes="80px"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
        </div>
        <h3 className="font-heading text-[10px] sm:text-[11px] text-white leading-tight line-clamp-2 mt-2">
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
      <div
        className={cn(
          "relative rounded-xl overflow-hidden glass-card border transition-all duration-500",
          ticketActive
            ? "scale-[0.985] shadow-[0_0_28px_-8px_hsla(354,85%,55%,0.12)]"
            : "hover:scale-[1.02] hover:shadow-[0_0_30px_-5px_hsla(354,85%,55%,0.15)]",
          cardClassName ?? "border-white/10 hover:border-primary"
        )}
        style={cardStyle}
      >
        {/* Image */}
        <div className="relative aspect-[4/3] overflow-hidden">
          <OptimizedImg
            src={imageSrc}
            alt={title}
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 40vw, 400px"
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
          />

          {/* Date badge - glass */}
          <div className="absolute top-3 left-3 bg-black/40 backdrop-blur-xl border border-white/10 text-white text-[11px] px-2.5 py-1 rounded-md font-light">
            {formattedDate}
          </div>

          {/* Save — top-right on photo, dark glass circle */}
          <button
            type="button"
            className="absolute top-3 right-3 z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-white/85 hover:text-white hover:bg-black/60 transition-colors"
            aria-label="Save event"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            <Heart className="h-[18px] w-[18px]" strokeWidth={2} />
          </button>

          {/* Bottom gradient */}
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent" />
        </div>

        {/* Info */}
        <div className="p-4 space-y-1">
          <h3 className="font-heading text-[13px] text-white leading-tight line-clamp-2">
            {title.toUpperCase()}
          </h3>

          {organizer?.trim() ? (
            <div className="flex items-center gap-2 min-w-0 pt-0.5">
              <div className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full bg-zinc-800 ring-1 ring-white/15">
                <OptimizedImg
                  src={organizerImageSrc}
                  alt=""
                  sizes="28px"
                  className="h-full w-full object-cover"
                />
              </div>
              <span className="text-[12px] text-zinc-400 font-light truncate">{organizer.trim()}</span>
            </div>
          ) : null}

          <p className="text-[13px] text-zinc-400 font-light truncate">
            {venue} • {city}
          </p>

          <div
            className={cn(
              "mt-1 flex items-center gap-2",
              startingPrice > 0 ? "justify-between" : "justify-end"
            )}
          >
            {startingPrice > 0 ? (
              <p className="text-[12px] text-zinc-500 font-light min-w-0">
                From <span className="text-white font-normal">${startingPrice}</span>
              </p>
            ) : null}
            <div className="flex items-center shrink-0 -mr-1 -mb-0.5 min-h-8">
              {isPast ? (
                <span
                  className="text-[11px] font-medium uppercase tracking-wide text-zinc-500 tabular-nums"
                  aria-label={t("common.expired")}
                >
                  {t("common.expired")}
                </span>
              ) : (
                <button
                  type="button"
                  className={cn(
                    "flex h-8 min-h-8 w-10 min-w-10 shrink-0 items-center justify-center overflow-visible rounded-full border font-medium",
                    "border-[hsl(30_72%_66%)] text-[hsl(30_70%_46%)] bg-gradient-to-br from-[hsl(36_100%_98%)] via-[hsl(35_100%_97%)] to-[hsl(32_90%_94%)] shadow-[0_8px_18px_-10px_hsl(30_62%_50%/0.42),inset_0_1px_0_0_rgba(255,255,255,0.72)]",
                    "transform-gpu will-change-transform",
                    "transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    "hover:border-[hsl(30_74%_60%)] hover:brightness-[1.02]",
                    "hover:scale-[1.09] hover:-translate-y-0.5",
                    "hover:shadow-[0_10px_24px_-8px_hsl(30_55%_40%/0.55),0_0_0_1px_hsl(30_70%_60%/0.22),inset_0_1px_0_0_rgba(255,255,255,0.8)]",
                    "active:scale-[0.95] active:translate-y-0 active:duration-150",
                    "motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:hover:translate-y-0 motion-reduce:hover:shadow-[0_8px_18px_-10px_hsl(30_62%_50%/0.42),inset_0_1px_0_0_rgba(255,255,255,0.72)]",
                    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(30_72%_66%)]"
                  )}
                  aria-label="Tickets"
                  onMouseEnter={() => setTicketActive(true)}
                  onMouseLeave={() => setTicketActive(false)}
                  onFocus={() => setTicketActive(true)}
                  onBlur={() => setTicketActive(false)}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate(`/events/${id}?buy=1`);
                  }}
                >
                  {/* Scale first (origin-left), then translate so the painted ticket sits dead-center in the pill */}
                  <span className="flex h-full w-full items-center justify-center leading-none">
                    <Ticket
                      className="block h-3.5 w-4 shrink-0 origin-left [transform:scaleX(1.48)_translate(-3px,0.5px)]"
                      strokeWidth={2}
                      aria-hidden
                    />
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
};
