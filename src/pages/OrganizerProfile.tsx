import { useState, useEffect } from "react";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import { Link } from "@/components/RouterLink";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Calendar, MapPin, Briefcase, Mail, ArrowRight, ChevronLeft, ChevronRight, UserPlus, UserCheck, Share2, ChevronDown, ChevronUp } from "lucide-react";
import { format } from "date-fns";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { OptimizedImg } from "@/components/OptimizedImg";
import { getEventImage } from "@/config/media";

/** Mock upcoming event for organizer */
interface OrganizerEvent {
  id: string;
  title: string;
  image: string;
  date: string;
  venue: string;
  city: string;
}

interface OrganizerProfileData {
  id: string;
  name: string;
  tagline: string;
  logo: string;
  about: string;
  location: string;
  email: string;
  eventsHosted: number;
  sinceYear: number;
  upcomingEvents: OrganizerEvent[];
  pastEvents: OrganizerEvent[];
}

const MOCK_UPCOMING: OrganizerEvent[] = [
  {
    id: "e1",
    title: "Summer Music Festival 2025",
    image: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600",
    date: "2025-07-15T20:00:00",
    venue: "Central Park",
    city: "New York",
  },
  {
    id: "e2",
    title: "Tech Conference 2025",
    image: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=600",
    date: "2025-06-20T09:00:00",
    venue: "Convention Center",
    city: "San Francisco",
  },
  {
    id: "e3",
    title: "Jazz & Blues Evening",
    image: "https://images.unsplash.com/photo-1511735111819-9a3f7709049c?w=600",
    date: "2025-06-10T19:00:00",
    venue: "Zaitunay Bay",
    city: "Beirut, Lebanon",
  },
];

const MOCK_PAST: OrganizerEvent[] = [
  {
    id: "p1",
    title: "Winter Gala 2024",
    image: "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=600",
    date: "2024-12-15T19:00:00",
    venue: "Grand Hall",
    city: "New York",
  },
  {
    id: "p2",
    title: "Indie Night Live",
    image: "https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=600",
    date: "2024-10-05T20:00:00",
    venue: "The Loft",
    city: "Brooklyn",
  },
  {
    id: "p3",
    title: "Corporate Summit 2024",
    image: "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=600",
    date: "2024-09-12T09:00:00",
    venue: "Convention Center",
    city: "San Francisco",
  },
];

function getMockProfile(
  id: string,
  state?: { name?: string; image?: string }
): OrganizerProfileData {
  const name = state?.name ?? "Organization Name";
  const logo = state?.image ?? "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=400";
  return {
    id,
    name,
    tagline: "Live events, conferences & experiences",
    logo,
    about:
      "We produce live events, festivals, and conferences that bring people together. From music and culture to tech and business, our mission is to create memorable experiences and lasting impact in every city we touch. Get in touch for partnerships and venue inquiries.",
    location: "New York, NY",
    email: "hello@organizer.com",
    eventsHosted: 48,
    sinceYear: 2019,
    upcomingEvents: MOCK_UPCOMING,
    pastEvents: MOCK_PAST,
  };
}

export default function OrganizerProfile() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { dir } = useLanguage();
  const state = location.state as { name?: string; image?: string } | undefined;

  const [profile, setProfile] = useState<OrganizerProfileData | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [showPastEvents, setShowPastEvents] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (id) {
      setProfile(getMockProfile(id, state));
      try {
        const key = `tazaker_follow_organizer_${id}`;
        setIsFollowing(localStorage.getItem(key) === "1");
      } catch {
        setIsFollowing(false);
      }
    }
  }, [id, state]);

  const toggleFollow = () => {
    if (!id) return;
    const next = !isFollowing;
    setIsFollowing(next);
    try {
      const key = `tazaker_follow_organizer_${id}`;
      if (next) localStorage.setItem(key, "1");
      else localStorage.removeItem(key);
    } catch {
      void 0;
    }
  };

  if (!id || !profile) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Navigation solidBackground logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png" />
        <p className="text-white/70">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black">
      <Navigation solidBackground logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png" />

      <div className="pt-24 pb-12 relative z-0">
        {/* Back arrow: same as login/signup page */}
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) navigate(-1);
            else navigate("/organizers");
          }}
          className={cn(
            "absolute top-[4.25rem] z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/90 hover:bg-white/10 hover:text-white transition-colors md:fixed md:z-40",
            dir === "rtl" ? "right-4" : "left-4"
          )}
          aria-label="Go back"
        >
          {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>

        {/* Cover strip — full-width, subtle gradient (company-style, not social) */}
        <div
          className="h-32 sm:h-40 w-full"
          style={{
            background: "linear-gradient(180deg, rgba(255,255,255,0.03) 0%, transparent 100%)",
          }}
        />
      </div>

      <div className="max-w-4xl mx-auto px-4 -mt-32 sm:-mt-40 pb-12 relative z-10">
        {/* Header block: square logo + name + tagline + stats (horizontal, formal) */}
        <header className="flex flex-col sm:flex-row gap-6 sm:gap-8 items-start mb-12">
          <div className="flex-shrink-0 w-24 h-24 sm:w-28 sm:h-28 rounded-lg overflow-hidden border border-white/10 bg-white/5 shadow-lg">
            <OptimizedImg
              priority
              src={profile.logo}
              alt={profile.name}
              sizes="112px"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold text-white">
              {profile.name}
            </h1>
            <p className="text-white/60 text-sm sm:text-base mt-1">
              {profile.tagline}
            </p>
            <div className="flex flex-wrap gap-4 sm:gap-6 mt-4 text-sm text-white/70">
              <span className="flex items-center gap-1.5">
                <Briefcase className="h-4 w-4 text-white/50" />
                <strong className="text-white">{profile.eventsHosted}</strong> events hosted
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-white/50" />
                Since {profile.sinceYear}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-white/50" />
                {profile.location}
              </span>
            </div>
            {/* Follow + Share buttons */}
            <div className="flex flex-wrap gap-3 mt-4">
              <button
                type="button"
                onClick={toggleFollow}
                className={cn(
                  "flex-shrink-0 flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition-all duration-200",
                  isFollowing
                    ? "border border-white/30 bg-white/10 text-white hover:bg-white/15"
                    : "text-[#f5f0e6] shadow-md hover:opacity-95 border-0"
                )}
                style={!isFollowing ? { background: "linear-gradient(135deg, hsl(5, 55%, 18%) 0%, hsl(8, 50%, 25%) 30%, hsl(10, 55%, 35%) 60%, hsl(10, 65%, 48%) 100%)" } : undefined}
                aria-label={isFollowing ? "Unfollow" : "Follow"}
              >
                {isFollowing ? (
                  <>
                    <UserCheck className="h-4 w-4" />
                    Following
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    Follow
                  </>
                )}
              </button>
              <Button
                size="sm"
                className="rounded-full text-[#f5f0e6] shadow-md hover:opacity-95 hover:shadow-lg transition-all duration-300 border-0"
                style={{ background: "linear-gradient(135deg, hsl(5, 55%, 18%) 0%, hsl(8, 50%, 25%) 30%, hsl(10, 55%, 35%) 60%, hsl(10, 65%, 48%) 100%)" }}
                aria-label="Share"
              >
                <Share2 className="h-4 w-4 mr-2" />
                Share
              </Button>
            </div>
          </div>
        </header>

        {/* About — left-accent block (distinct from artist bio style) */}
        <section className="mb-12">
          <h2 className="text-xs font-semibold text-white/50 uppercase tracking-widest mb-4">
            About
          </h2>
          <div className="pl-4 border-l-2 border-white/20">
            <p className="text-white/85 text-sm sm:text-base leading-relaxed">
              {profile.about}
            </p>
          </div>
        </section>

        {/* Upcoming events — rectangular cards grid (not gallery grid) */}
        <section className="mb-12">
          <h2 className="text-xs font-semibold text-white/50 uppercase tracking-widest mb-4">
            Upcoming events
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {profile.upcomingEvents.map((event) => (
              <Link
                key={event.id}
                to={`/events/${event.id}`}
                className="group block rounded-lg border border-white/10 bg-white/5 overflow-hidden hover:bg-white/[0.07] hover:border-white/15 transition-all"
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <OptimizedImg
                    src={getEventImage(event.image)}
                    alt=""
                    sizes="(max-width: 640px) 100vw, 33vw"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-3">
                  <h3 className="font-semibold text-white text-sm line-clamp-2">
                    {event.title}
                  </h3>
                  <p className="text-white/50 text-xs mt-1">
                    {format(new Date(event.date), "EEE d MMM")} · {event.venue}
                  </p>
                  <span className="inline-flex items-center gap-1 text-white/40 text-xs mt-2 group-hover:text-white/60">
                    View event
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowPastEvents((v) => !v)}
            className="mt-6 flex w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-white/25 bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-white/10 transition-colors"
            aria-expanded={showPastEvents}
          >
            {showPastEvents ? (
              <>
                <ChevronUp className="h-4 w-4" />
                Hide past events
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4" />
                View all events
              </>
            )}
          </button>

          {/* Past events — opens below Upcoming when "View all events" is pressed */}
          {showPastEvents && (
            <div className="pt-8 border-t border-white/10 mt-8 animate-in fade-in slide-in-from-top-2 duration-300">
              <h2 className="text-xs font-semibold text-white/50 uppercase tracking-widest mb-4">
                Past events
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {profile.pastEvents.map((event) => (
                  <Link
                    key={event.id}
                    to={`/events/${event.id}`}
                    className="group block rounded-lg border border-white/10 bg-white/5 overflow-hidden hover:bg-white/[0.07] hover:border-white/15 transition-all opacity-90 hover:opacity-100"
                  >
                    <div className="aspect-[4/3] overflow-hidden">
                      <OptimizedImg
                        src={getEventImage(event.image)}
                        alt=""
                        sizes="(max-width: 640px) 100vw, 33vw"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 grayscale-[25%] group-hover:grayscale-0"
                      />
                    </div>
                    <div className="p-3">
                      <h3 className="font-semibold text-white text-sm line-clamp-2">
                        {event.title}
                      </h3>
                      <p className="text-white/50 text-xs mt-1">
                        {format(new Date(event.date), "EEE d MMM yyyy")} · {event.venue}
                      </p>
                      <span className="inline-flex items-center gap-1 text-white/40 text-xs mt-2 group-hover:text-white/60">
                        View event
                        <ArrowRight className="h-3 w-3" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* CTA — Contact organizer */}
        <div className="flex flex-wrap gap-3 justify-center md:justify-start">
          <Button
            className="rounded-full text-[#f5f0e6] shadow-md hover:opacity-95 hover:shadow-lg transition-all duration-300 border-0 px-6 py-3"
            style={{
              background: "linear-gradient(135deg, hsl(5, 55%, 18%) 0%, hsl(8, 50%, 25%) 30%, hsl(10, 55%, 35%) 60%, hsl(10, 65%, 48%) 100%)",
            }}
          >
            <Mail className="h-4 w-4 mr-2" />
            Contact organizer
          </Button>
        </div>

        {/* Back link */}
        <div className="mt-10 pt-8 border-t border-white/10">
          <Link to="/organizers" className="text-white/60 hover:text-white text-sm">
            ← Back to organizers
          </Link>
        </div>
      </div>

      <Footer />
    </div>
  );
}
