import { useState, useEffect } from "react";
import { useParams, useLocation, Link, useNavigate } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import {
  Grid3X3,
  MessageCircle,
  Heart,
  MessageSquare,
  Share2,
  MapPin,
  Pencil,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  UserCheck,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/services/api";

/** Mock note (tweet-like post) */
interface ArtistNote {
  id: string;
  text: string;
  image?: string;
  date: string;
  likes: number;
  replies: number;
}

/** Artist profile - from API or mock fallback */
interface ArtistProfileData {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  coverImage?: string;
  bio: string;
  location?: string;
  link?: string;
  instagramUrl?: string | null;
  eventsCount: number;
  followersCount: number;
  gallery: string[];
  notes: ArtistNote[];
}

const MOCK_GALLERY = [
  "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=600",
  "https://images.unsplash.com/photo-1511192336575-5a79af67a629?w=600",
  "https://images.unsplash.com/photo-1571266028243-d220e8d2d5a4?w=600",
  "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600",
  "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=600",
  "https://images.unsplash.com/photo-1501612780327-45045538702b?w=600",
];

const MOCK_NOTES: ArtistNote[] = [
  {
    id: "1",
    text: "New set dropping next week. Can’t wait to see you all at the show.",
    date: "2h ago",
    likes: 124,
    replies: 12,
  },
  {
    id: "2",
    text: "Studio day. Working on something special for the festival.",
    image: "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=800",
    date: "1d ago",
    likes: 89,
    replies: 5,
  },
  {
    id: "3",
    text: "Thank you Berlin. That energy was unreal.",
    date: "3d ago",
    likes: 342,
    replies: 28,
  },
];

function getMockProfile(id: string, state?: { name?: string; image?: string }): ArtistProfileData {
  const name = state?.name ?? "Artist Name";
  const avatar = state?.image ?? "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400";
  return {
    id,
    name,
    handle: `@artist_${id}`,
    avatar,
    bio: "Producer · DJ · Live performer. Creating moments you’ll remember. Book for events & collabs.",
    location: "New York, NY",
    link: "tazaker.com/artists",
    eventsCount: 24,
    followersCount: 12500,
    gallery: MOCK_GALLERY,
    notes: MOCK_NOTES,
  };
}

type Tab = "gallery" | "notes";

export default function ArtistProfile() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { dir } = useLanguage();
  const state = location.state as { name?: string; image?: string } | undefined;

  const [profile, setProfile] = useState<ArtistProfileData | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("gallery");
  const [isFollowing, setIsFollowing] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const artist = await apiRequest<{ id: string; name: string; imageUrl: string; bio: string; instagramUrl: string | null; instagramHandle: string | null }>(`/artists/${id}`);
        if (cancelled) return;
        const handle = artist.instagramHandle ? `@${artist.instagramHandle}` : (artist.instagramUrl ? `@${artist.instagramUrl.replace(/^https?:\/\/(www\.)?instagram\.com\/([^/]+)\/?.*$/i, "$2")}` : `@artist_${id}`);
        setProfile({
          id: artist.id,
          name: artist.name,
          handle,
          avatar: artist.imageUrl?.startsWith("http") ? artist.imageUrl : (window.location.origin + artist.imageUrl),
          bio: artist.bio || "",
          instagramUrl: artist.instagramUrl || undefined,
          eventsCount: 24,
          followersCount: 12500,
          gallery: MOCK_GALLERY,
          notes: MOCK_NOTES,
        });
      } catch {
        if (!cancelled) setProfile(getMockProfile(id, state));
      }
      if (!cancelled) {
        try {
          const key = `tazaker_follow_artist_${id}`;
          setIsFollowing(localStorage.getItem(key) === "1");
        } catch {
          setIsFollowing(false);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [id, state]);

  const toggleFollow = () => {
    if (!id) return;
    const next = !isFollowing;
    setIsFollowing(next);
    try {
      const key = `tazaker_follow_artist_${id}`;
      if (next) localStorage.setItem(key, "1");
      else localStorage.removeItem(key);
    } catch {}
  };

  if (!id || !profile) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Navigation solidBackground logoSrc="/footer-emblem/tazaker_logo-creamy_cutout.png" />
        <p className="text-white/70">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black">
      <Navigation solidBackground logoSrc="/footer-emblem/tazaker_logo-creamy_cutout.png" />

      <div className="pt-24 pb-12 relative z-0">
        {/* Back arrow: same as organizer profile / login */}
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) navigate(-1);
            else navigate("/artists");
          }}
          className={cn(
            "absolute top-[4.25rem] z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/90 hover:bg-white/10 hover:text-white transition-colors",
            dir === "rtl" ? "right-4" : "left-4"
          )}
          aria-label="Go back"
        >
          {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>

        <div className="max-w-3xl mx-auto px-4">
          {/* Profile header — Instagram-style */}
          <header className="mb-8">
            <div className="flex flex-col sm:flex-row gap-6 sm:gap-10 items-start">
              {/* Avatar */}
              <div className="flex-shrink-0 mx-auto sm:mx-0">
                <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full overflow-hidden ring-2 ring-white/10">
                  <img
                    src={profile.avatar}
                    alt={profile.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="flex-1 min-w-0 text-center sm:text-left">
                <h1 className="text-xl sm:text-2xl font-heading font-bold text-white">
                  {profile.name}
                </h1>
                <p className="text-white/50 text-sm mt-0.5">
                  {profile.instagramUrl ? (
                    <a
                      href={profile.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white/80 transition-colors"
                    >
                      {profile.handle}
                    </a>
                  ) : (
                    profile.handle
                  )}
                </p>

                {/* Stats */}
                <div className="flex flex-wrap gap-4 mt-4 justify-center sm:justify-start text-white/80 text-sm">
                  <span><strong className="text-white">{profile.eventsCount}</strong> events</span>
                  <span><strong className="text-white">{profile.followersCount.toLocaleString()}</strong> followers</span>
                </div>

                {/* Bio */}
                <p className="text-white/90 text-sm mt-4 leading-relaxed max-w-md">
                  {profile.bio}
                </p>
                {profile.location && (
                  <p className="text-white/60 text-sm mt-2 flex items-center gap-1.5 justify-center sm:justify-start">
                    <MapPin className="h-4 w-4 flex-shrink-0" />
                    {profile.location}
                  </p>
                )}
                {profile.link && (
                  <a
                    href={`https://${profile.link}`}
                    className="text-[#8b9dc3] hover:underline text-sm mt-1 inline-block"
                  >
                    {profile.link}
                  </a>
                )}

                {/* Actions */}
                <div className="flex flex-wrap gap-3 mt-6 justify-center sm:justify-start">
                  <button
                    type="button"
                    onClick={toggleFollow}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition-all duration-200 border-0",
                      isFollowing
                        ? "border border-white/30 bg-white/10 text-white hover:bg-white/15"
                        : "text-[#f5f0e6] shadow-md hover:opacity-95"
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
                    className="rounded-full bg-white text-black hover:bg-white/90"
                  >
                    <Pencil className="h-4 w-4 mr-2" />
                    Edit profile
                  </Button>
                  <Button
                    size="sm"
                    className="rounded-full text-[#f5f0e6] shadow-md hover:opacity-95 hover:shadow-lg transition-all duration-300 border-0"
                    style={{
                      background: "linear-gradient(135deg, hsl(5, 55%, 18%) 0%, hsl(8, 50%, 25%) 30%, hsl(10, 55%, 35%) 60%, hsl(10, 65%, 48%) 100%)",
                    }}
                  >
                    Share
                  </Button>
                </div>
              </div>
            </div>
          </header>

          {/* Tabs: Gallery | Notes */}
          <div className="border-b border-white/10 mb-6">
            <div className="flex gap-8">
              <button
                type="button"
                onClick={() => setActiveTab("gallery")}
                className={`flex items-center gap-2 py-3 border-b-2 transition-colors ${
                  activeTab === "gallery"
                    ? "border-white text-white"
                    : "border-transparent text-white/50 hover:text-white/70"
                }`}
              >
                <Grid3X3 className="h-5 w-5" />
                Gallery
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("notes")}
                className={`flex items-center gap-2 py-3 border-b-2 transition-colors ${
                  activeTab === "notes"
                    ? "border-white text-white"
                    : "border-transparent text-white/50 hover:text-white/70"
                }`}
              >
                <MessageCircle className="h-5 w-5" />
                Notes
              </button>
            </div>
          </div>

          {/* Gallery grid — 3 columns like Instagram */}
          {activeTab === "gallery" && (
            <div className="grid grid-cols-3 gap-1 sm:gap-2">
              {profile.gallery.map((src, i) => (
                <div
                  key={i}
                  className="aspect-square rounded-lg overflow-hidden bg-white/5"
                >
                  <img
                    src={src}
                    alt=""
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Notes feed — tweet-like */}
          {activeTab === "notes" && (
            <div className="space-y-4">
              {profile.notes.map((note) => (
                <article
                  key={note.id}
                  className="rounded-xl border border-white/10 bg-white/5 p-4 hover:bg-white/[0.07] transition-colors"
                >
                  <div className="flex gap-3">
                    <div className="flex-shrink-0">
                      <div className="w-10 h-10 rounded-full overflow-hidden ring-1 ring-white/10">
                        <img
                          src={profile.avatar}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-white">{profile.name}</span>
                        <span className="text-white/40 text-sm">{note.date}</span>
                      </div>
                      <p className="text-white/90 text-sm mt-1 whitespace-pre-wrap">
                        {note.text}
                      </p>
                      {note.image && (
                        <div className="mt-3 rounded-lg overflow-hidden max-w-sm">
                          <img
                            src={note.image}
                            alt=""
                            className="w-full h-auto object-cover"
                          />
                        </div>
                      )}
                      <div className="flex items-center gap-4 mt-3 text-white/50 text-sm">
                        <button type="button" className="flex items-center gap-1.5 hover:text-white/80">
                          <MessageSquare className="h-4 w-4" />
                          {note.replies}
                        </button>
                        <button type="button" className="flex items-center gap-1.5 hover:text-white/80">
                          <Heart className="h-4 w-4" />
                          {note.likes}
                        </button>
                        <button type="button" className="flex items-center gap-1.5 hover:text-white/80">
                          <Share2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Back to artists */}
          <div className="mt-10 text-center">
            <Link
              to="/artists"
              className="text-white/60 hover:text-white text-sm"
            >
              ← Back to artists
            </Link>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
