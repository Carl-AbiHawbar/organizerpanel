import { useState, useEffect, useRef } from "react";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Grid3X3,
  MessageCircle,
  Heart,
  MessageSquare,
  Share2,
  Bookmark,
  MoreHorizontal,
  Smile,
  MapPin,
  Pencil,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  UserCheck,
  Layers,
  X,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn, encodeMediaPath, normalizeArtistImagePath } from "@/lib/utils";
import {
  apiRequest,
  clearOrganizerSession,
  getOrganizerSessionValid,
  ORGANIZER_SESSION_EXPIRED_EVENT,
  ORGANIZER_SESSION_STARTED_EVENT,
} from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import { ArtistProfileVideo } from "@/components/ArtistProfileVideo";
import { ArtistPostCarousel } from "@/components/ArtistPostCarousel";
import { PostMediaPinchZoom } from "@/components/PostMediaPinchZoom";
import { AccountMenuOverlay } from "@/components/AccountMenuOverlay";
import { FullScreenSearch } from "@/components/FullScreenSearch";
import { OptimizedImg, RasterWebpPicture } from "@/components/OptimizedImg";

function getInitialsFromEmail(email: string | null): string {
  if (!email || !email.includes("@")) return "?";
  const part = email.split("@")[0].trim();
  if (!part) return "?";
  const two = part.slice(0, 2).toUpperCase();
  return two.length === 2 ? two : two[0] || "?";
}

/** Mock note (tweet-like post) */
interface ArtistNote {
  id: string;
  text: string;
  image?: string;
  date: string;
  likes: number;
  replies: number;
}

interface ArtistPost {
  id: string;
  mediaUrl: string;
  /** Multi-bitrate HLS (.m3u8). When set, playback starts at lowest rung and adapts to bandwidth (Safari native, others via hls.js). */
  hlsUrl?: string;
  /** Optional low-bitrate mp4 for progressive “fast start”; upgrades to mediaUrl when the connection looks fast enough. */
  mediaUrlLow?: string;
  /** Shown as `<video poster>` while the file buffers (cheap vs decoding first frames). */
  posterUrl?: string;
  /** When `mediaType` is `carousel`, all slide URLs (first should match `mediaUrl` for grid thumb). */
  carouselUrls?: string[];
  /** Per carousel slide (same length as `carouselUrls`): for video slides, optional low-res MP4 + poster for faster first paint. */
  carouselSlideMeta?: Array<{ srcLow?: string; poster?: string } | undefined>;
  mediaType: "image" | "video" | "carousel";
  caption: string;
  likes: number;
  comments: number;
  location?: string;
  dateLabel?: string;
  likedBy?: string;
  commentsList?: Array<{ id: string; user: string; text: string; likes?: number; dateLabel?: string }>;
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
  gallery: ArtistPost[];
  notes: ArtistNote[];
}

const MOCK_GALLERY: ArtistPost[] = [
  {
    id: "p1",
    mediaUrl: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=1200",
    mediaType: "image",
    caption: "Studio mood. Building new ideas for the next show.",
    likes: 1248,
    comments: 52,
    location: "Dallas, Texas",
    dateLabel: "2d",
    likedBy: "hassunrahhal__",
    commentsList: [
      { id: "c1", user: "tiesto", text: "From Dallas to the moon! 🚀", likes: 381, dateLabel: "2d" },
      { id: "c2", user: "firebeatz", text: "🔥🔥", likes: 4, dateLabel: "2d" },
      { id: "c3", user: "silodallas", text: "amazing show as always 🖤", likes: 39, dateLabel: "2d" },
    ],
  },
  {
    id: "p2",
    mediaUrl: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?w=1200",
    mediaType: "image",
    caption: "Crowd energy tonight was unreal. Thank you.",
    likes: 1823,
    comments: 77,
    location: "Ibiza, Spain",
    dateLabel: "4d",
    likedBy: "musiclover_21",
  },
  {
    id: "p3",
    mediaUrl: "https://images.unsplash.com/photo-1571266028243-d220e8d2d5a4?w=1200",
    mediaType: "image",
    caption: "Quick photo dump from rehearsal day.",
    likes: 963,
    comments: 34,
    location: "Berlin, Germany",
    dateLabel: "1w",
    likedBy: "studio.vibes",
  },
  {
    id: "p4",
    mediaUrl: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200",
    mediaType: "image",
    caption: "Back on stage and loving every second.",
    likes: 2140,
    comments: 89,
    location: "Miami, Florida",
    dateLabel: "1w",
    likedBy: "afterhours.live",
  },
  {
    id: "p5",
    mediaUrl: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=1200",
    mediaType: "image",
    caption: "Late-night session. New music loading.",
    likes: 1316,
    comments: 48,
    location: "Amsterdam",
    dateLabel: "2w",
    likedBy: "beatdaily",
  },
  {
    id: "p6",
    mediaUrl: "https://images.unsplash.com/photo-1501612780327-45045538702b?w=1200",
    mediaType: "image",
    caption: "City lights and sound checks.",
    likes: 874,
    comments: 29,
    location: "Los Angeles",
    dateLabel: "3w",
    likedBy: "clubscene",
  },
];

/** Slides for a carousel post (single post, multiple images). */
function getCarouselUrls(post: ArtistPost): string[] {
  if (post.mediaType === "carousel" && post.carouselUrls?.length) return post.carouselUrls;
  return [post.mediaUrl];
}

function isVideoSlideUrl(url: string): boolean {
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(url.trim());
}

const ANYMA_GALLERY: ArtistPost[] = [
  {
    id: "anyma-carousel-1",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/Anyma/AnymaP(1-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/Anyma/AnymaP(1-1).webp",
      "/media/artists/profile-posts/Anyma/AnymaP(1-2).webp",
      "/media/artists/profile-posts/Anyma/AnymaP(1-3).webp",
    ],
    caption: "Afterlife · Genesys. Three frames from the latest visual chapter.",
    likes: 12840,
    comments: 186,
    location: "Worldwide",
    dateLabel: "1w",
    likedBy: "afterlife.ofc",
    commentsList: [
      { id: "ac1", user: "fan_genesys", text: "This universe keeps expanding 🔮", likes: 412, dateLabel: "5d" },
      { id: "ac2", user: "melodic_mtl", text: "Stunning visuals as always", likes: 89, dateLabel: "4d" },
    ],
  },
  {
    id: "anyma-carousel-2",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/Anyma/AnymaP (3-2).webp",
    carouselUrls: [
      "/media/artists/profile-posts/Anyma/AnymaP (3-2).webp",
      "/media/artists/profile-posts/Anyma/AnymaP (3-1).webp",
    ],
    caption: "Genesys · A two-frame glimpse of the next chapter.",
    likes: 7420,
    comments: 96,
    location: "Worldwide",
    dateLabel: "1w",
    likedBy: "genesys.daily",
    commentsList: [
      { id: "ac3", user: "visuals_only", text: "The colors in this one are unreal.", likes: 138, dateLabel: "3d" },
    ],
  },
  {
    id: "anyma-carousel-3",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/Anyma/AnymaP (2-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/Anyma/AnymaP (2-1).webp",
      "/media/artists/profile-posts/Anyma/AnymaP (2-2).webp",
    ],
    caption: "Genesys · Two more frames from the same night.",
    likes: 6210,
    comments: 74,
    location: "Worldwide",
    dateLabel: "2w",
    likedBy: "genesys.daily",
    commentsList: [
      { id: "ac4", user: "afterlife_fan", text: "The transition between these two is perfect.", likes: 98, dateLabel: "1w" },
    ],
  },
  {
    id: "anyma-video-4",
    mediaType: "video",
    mediaUrl: "/media/artists/profile-posts/Anyma/Video (1-1).mp4",
    caption: "Anyma live cut from the latest show.",
    likes: 9540,
    comments: 121,
    location: "Worldwide",
    dateLabel: "3d",
    likedBy: "afterlife.ofc",
    commentsList: [
      { id: "ac5", user: "visuals_only", text: "This drop is insane.", likes: 221, dateLabel: "2d" },
    ],
  },
];

const TIESTO_GALLERY: ArtistPost[] = [
  {
    id: "tiesto-2",
    mediaUrl: "/media/artists/profile-posts/tiesto/tiesto-video(1-1).mp4",
    mediaType: "video",
    caption: "Peak-time energy in Dallas. What a night.",
    likes: 19820,
    comments: 24,
    location: "Dallas, Texas",
    dateLabel: "2d",
    likedBy: "clubscene",
  },
  {
    id: "tiesto-1",
    mediaUrl: "/media/artists/profile-posts/tiesto/Tiesto(1-1).webp",
    mediaType: "image",
    caption: "Dallas, Texas. From Dallas to the moon! 🚀",
    likes: 20600,
    comments: 30,
    location: "Dallas, Texas",
    dateLabel: "2d",
    likedBy: "hassunrahhal__",
    commentsList: [
      { id: "tc1", user: "tiesto", text: "Thank y'all for an incredible night!! 🙏💜🎉", likes: 381, dateLabel: "2d" },
      { id: "tc2", user: "firebeatz", text: "🔥🔥", likes: 4, dateLabel: "2d" },
      { id: "tc3", user: "silodallas", text: "amazing show as always 🖤", likes: 39, dateLabel: "2d" },
    ],
  },
  {
    id: "tiesto-3",
    mediaUrl: "/media/artists/profile-posts/tiesto/tiesto-video(2-1).mp4",
    mediaType: "video",
    caption: "Another angle from the set. See you next city.",
    likes: 17240,
    comments: 18,
    location: "Dallas, Texas",
    dateLabel: "2d",
    likedBy: "festivalvibes",
  },
];

const HAIFA_WEHBE_GALLERY: ArtistPost[] = [
  {
    id: "haifa-carousel-1",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/HaifaWehbe/haifaP (1-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/HaifaWehbe/haifaP (1-1).webp",
      "/media/artists/profile-posts/HaifaWehbe/haifaP(1-2).webp",
      "/media/artists/profile-posts/HaifaWehbe/haifaP(1-3).webp",
    ],
    caption: "Arabic pop · Performer. Glossy production and bold charisma.",
    likes: 12400,
    comments: 142,
    location: "Lebanon",
    dateLabel: "3d",
    likedBy: "haifawehbe",
    commentsList: [
      { id: "hw1", user: "arabic_pop_fan", text: "Queen of Arabic pop 👑", likes: 256, dateLabel: "2d" },
      { id: "hw2", user: "music_lover", text: "Stunning as always", likes: 89, dateLabel: "1d" },
    ],
  },
  {
    id: "haifa-carousel-2",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/HaifaWehbe/haifaP(2-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/HaifaWehbe/haifaP(2-1).webp",
      "/media/artists/profile-posts/HaifaWehbe/haifaP(2-2).webp",
      "/media/artists/profile-posts/HaifaWehbe/haifaP(2-3).webp",
    ],
    caption: "Another night, another story. Three moments from the stage.",
    likes: 9800,
    comments: 88,
    location: "Lebanon",
    dateLabel: "1w",
    likedBy: "haifawehbe",
    commentsList: [
      { id: "hw3", user: "fan_lb", text: "Iconic 🔥", likes: 112, dateLabel: "5d" },
      { id: "hw4", user: "dancefloor_vibes", text: "Can't get enough of these shots", likes: 67, dateLabel: "4d" },
    ],
  },
  {
    id: "haifa-carousel-3",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/HaifaWehbe/haifaP(3-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/HaifaWehbe/haifaP(3-1).webp",
      "/media/artists/profile-posts/HaifaWehbe/haifaP(3-2).webp",
    ],
    caption: "Two frames from the same night. Thank you for the love.",
    likes: 7650,
    comments: 61,
    location: "Lebanon",
    dateLabel: "2w",
    likedBy: "haifawehbe",
    commentsList: [
      { id: "hw5", user: "pop_arabia", text: "Perfection ✨", likes: 94, dateLabel: "1w" },
      { id: "hw6", user: "night_out_lb", text: "These two are everything", likes: 41, dateLabel: "1w" },
    ],
  },
  {
    id: "haifa-carousel-4",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/HaifaWehbe/haifaP(4-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/HaifaWehbe/haifaP(4-1).webp",
      "/media/artists/profile-posts/HaifaWehbe/haifaP(4-2).webp",
    ],
    caption: "Two more moments to remember. Grateful for every show.",
    likes: 6200,
    comments: 48,
    location: "Lebanon",
    dateLabel: "3w",
    likedBy: "haifawehbe",
    commentsList: [
      { id: "hw7", user: "arabic_music_fan", text: "Love these 💜", likes: 73, dateLabel: "2w" },
      { id: "hw8", user: "concert_goer", text: "Best night ever", likes: 32, dateLabel: "2w" },
    ],
  },
];

const MAYYAS_GALLERY: ArtistPost[] = [
  {
    id: "mayyas-carousel-1",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/mayyas/MayyasP (1-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/mayyas/MayyasP (1-1).webp",
      "/media/artists/profile-posts/mayyas/MayyasV (1-2) .mp4",
    ],
    caption:
      "Dance & performance · Lebanese formation—cinematic choreography, precision and emotion on stage.",
    likes: 8920,
    comments: 156,
    location: "Lebanon",
    dateLabel: "1w",
    likedBy: "mayyasofficial",
    commentsList: [
      { id: "my1", user: "dance_lb", text: "Every frame is art 🔥", likes: 214, dateLabel: "4d" },
      { id: "my2", user: "stage_vibes", text: "Swipe for the clip—goosebumps.", likes: 98, dateLabel: "3d" },
    ],
  },
  {
    id: "mayyas-carousel-2",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/mayyas/MayyasV (2-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/mayyas/MayyasV (2-1).webp",
      "/media/artists/profile-posts/mayyas/MayyasV (2-2) .mp4",
    ],
    caption: "Another moment from the stage—still frame, then motion. Swipe for the full take.",
    likes: 6540,
    comments: 89,
    location: "Lebanon",
    dateLabel: "2w",
    likedBy: "mayyasofficial",
    commentsList: [
      { id: "my3", user: "choreo_daily", text: "The transition into the video 😮", likes: 156, dateLabel: "1w" },
      { id: "my4", user: "beirut_nights", text: "So proud 🇱🇧", likes: 72, dateLabel: "1w" },
    ],
  },
  {
    id: "mayyas-carousel-3",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/mayyas/mayyasV (3-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/mayyas/mayyasV (3-1).webp",
      "/media/artists/profile-posts/mayyas/mayyasV (3-2).mp4",
    ],
    caption: "Third look—still, then the full clip. Swipe for video.",
    likes: 5120,
    comments: 64,
    location: "Lebanon",
    dateLabel: "3w",
    likedBy: "mayyasofficial",
    commentsList: [
      { id: "my5", user: "movement_lab", text: "That opening shot 🤍", likes: 88, dateLabel: "2w" },
    ],
  },
];

const HUGEL_GALLERY: ArtistPost[] = [
  {
    id: "hugel-1",
    mediaType: "image",
    mediaUrl: "/media/artists/profile-posts/hugel/hugelP (1-1).webp",
    caption: "Latin house energy—hooks, sunshine and festival-ready grooves.",
    likes: 11200,
    comments: 178,
    location: "Worldwide",
    dateLabel: "4d",
    likedBy: "hugel",
    commentsList: [
      { id: "hg1", user: "house_daily", text: "This vibe never misses 🔥", likes: 201, dateLabel: "3d" },
    ],
  },
  {
    id: "hugel-2",
    mediaType: "image",
    mediaUrl: "/media/artists/profile-posts/hugel/hugelP (2-1).webp",
    caption: "Studio · stage · crowd—another frame from the road.",
    likes: 9840,
    comments: 132,
    location: "Worldwide",
    dateLabel: "1w",
    likedBy: "hugel",
    commentsList: [
      { id: "hg2", user: "festival_circuit", text: "See you on the floor ✨", likes: 94, dateLabel: "5d" },
    ],
  },
  {
    id: "hugel-carousel-3",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/hugel/hugel (3-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/hugel/hugel (3-1).webp",
      "/media/artists/profile-posts/hugel/hugel (3-2).mp4",
    ],
    carouselSlideMeta: [
      undefined,
      {
        srcLow: "/media/artists/profile-posts/hugel/hugel (3-2)-low.mp4",
        poster: "/media/artists/profile-posts/hugel/hugel (3-2)-poster.webp",
      },
    ],
    caption: "Still frame, then the drop—swipe for the clip.",
    likes: 14200,
    comments: 210,
    location: "Worldwide",
    dateLabel: "2d",
    likedBy: "hugel",
    commentsList: [
      { id: "hg3", user: "latin_house_fan", text: "That second slide hits different 🔊", likes: 312, dateLabel: "1d" },
    ],
  },
];

const BLACK_COFFEE_GALLERY: ArtistPost[] = [
  {
    id: "black-coffee-carousel-1",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/blackCoffee/Black-Coffee (1-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/blackCoffee/Black-Coffee (1-1).webp",
      "/media/artists/profile-posts/blackCoffee/Black-Coffee (1-2).webp",
      "/media/artists/profile-posts/blackCoffee/Black-Coffee (1-3).webp",
    ],
    caption:
      "Afro house · Elegant percussion, soulful textures and deep global grooves—three moments from the set.",
    likes: 24800,
    comments: 318,
    location: "Worldwide",
    dateLabel: "3d",
    likedBy: "realblackcoffee",
    commentsList: [
      { id: "bc1", user: "afro_house_daily", text: "Swipe through—every frame is a mood 🖤", likes: 512, dateLabel: "2d" },
      { id: "bc2", user: "deep_grooves", text: "Unreal energy", likes: 144, dateLabel: "2d" },
    ],
  },
  {
    id: "black-coffee-carousel-2",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/blackCoffee/Black-Coffee (2-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/blackCoffee/Black-Coffee (2-1).webp",
      "/media/artists/profile-posts/blackCoffee/Black-Coffee (2-2).webp",
    ],
    caption: "Two more frames from the road—depth, groove, and that signature Afro house pulse.",
    likes: 18900,
    comments: 241,
    location: "Worldwide",
    dateLabel: "1w",
    likedBy: "realblackcoffee",
    commentsList: [
      { id: "bc3", user: "house_family", text: "Second slide is everything 🔊", likes: 288, dateLabel: "5d" },
    ],
  },
  {
    id: "black-coffee-carousel-3",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/blackCoffee/Black-Coffee (3-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/blackCoffee/Black-Coffee (3-1).webp",
      "/media/artists/profile-posts/blackCoffee/Black-Coffee (3-2).mp4",
    ],
    caption: "Still frame, then motion—Afro house energy in two beats. Swipe for the clip.",
    likes: 21400,
    comments: 289,
    location: "Worldwide",
    dateLabel: "5d",
    likedBy: "realblackcoffee",
    commentsList: [
      { id: "bc4", user: "soulistic_vibes", text: "That second slide hits different 🖤", likes: 341, dateLabel: "4d" },
      { id: "bc5", user: "deep_house_cpt", text: "The groove in this clip is unreal", likes: 112, dateLabel: "3d" },
    ],
  },
];

const BORIS_BREJCHA_GALLERY: ArtistPost[] = [
  {
    id: "boris-brejcha-carousel-1",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/borisB/BorisB (1-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/borisB/BorisB (1-1).webp",
      "/media/artists/profile-posts/borisB/borisB (1-2).webp",
    ],
    caption: "High-tech minimal · Two frames from the show—precision grooves and that unmistakable energy.",
    likes: 22100,
    comments: 276,
    location: "Worldwide",
    dateLabel: "4d",
    likedBy: "borisbrejcha",
    commentsList: [
      { id: "bb1", user: "minimal_techno_lb", text: "Second slide is pure tension 🔊", likes: 401, dateLabel: "3d" },
      { id: "bb2", user: "fckng_serious", text: "Swipe through—both hits different", likes: 156, dateLabel: "2d" },
    ],
  },
  {
    id: "boris-brejcha-carousel-2",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/borisB/borisB(2-2).webp",
    carouselUrls: [
      "/media/artists/profile-posts/borisB/borisB(2-2).webp",
      "/media/artists/profile-posts/borisB/borisB(2-1).webp",
      "/media/artists/profile-posts/borisB/borisB(2-3).webp",
    ],
    caption: "Three angles from the night—masks up, crowd down, minimal techno full throttle.",
    likes: 19800,
    comments: 243,
    location: "Worldwide",
    dateLabel: "1w",
    likedBy: "borisbrejcha",
    commentsList: [
      { id: "bb3", user: "techno_archive", text: "Slide 3 is insane 🔥", likes: 322, dateLabel: "5d" },
      { id: "bb4", user: "berlin_basement", text: "The energy jumps off the screen", likes: 88, dateLabel: "4d" },
    ],
  },
  {
    id: "boris-brejcha-carousel-3",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/borisB/borisB (3-1).mp4",
    carouselUrls: [
      "/media/artists/profile-posts/borisB/borisB (3-1).mp4",
      "/media/artists/profile-posts/borisB/borisB (3-2).mp4",
    ],
    caption: "FCKNG SERIOUS · Two cuts from the floor—swipe for the next angle.",
    likes: 17500,
    comments: 198,
    location: "Worldwide",
    dateLabel: "2w",
    likedBy: "borisbrejcha",
    commentsList: [
      { id: "bb5", user: "minimal_mask", text: "Second clip goes harder every time 🔊", likes: 267, dateLabel: "1w" },
      { id: "bb6", user: "techno_tour", text: "Carousel with two videos is sick", likes: 94, dateLabel: "1w" },
    ],
  },
  {
    id: "boris-brejcha-carousel-4",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/borisB/borisB (4-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/borisB/borisB (4-1).webp",
      "/media/artists/profile-posts/borisB/borisB (4-2).mp4",
    ],
    caption: "Still frame, then the full take—swipe for the clip from the set.",
    likes: 16200,
    comments: 184,
    location: "Worldwide",
    dateLabel: "3w",
    likedBy: "borisbrejcha",
    commentsList: [
      { id: "bb7", user: "fckng_family", text: "That transition into the video 😮", likes: 198, dateLabel: "2w" },
      { id: "bb8", user: "techno_visuals", text: "Opening shot is perfect", likes: 76, dateLabel: "2w" },
    ],
  },
];

const AMR_DIAB_GALLERY: ArtistPost[] = [
  {
    id: "amr-diab-carousel-1",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/amrDiab/AmrP (1-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/amrDiab/AmrP (1-1).webp",
      "/media/artists/profile-posts/amrDiab/AmrP (1-2).webp",
    ],
    caption: "Arabic pop · Two moments from the night—lights, crowd, and that signature sound.",
    likes: 84200,
    comments: 1204,
    location: "Worldwide",
    dateLabel: "3d",
    likedBy: "amrdiab",
    commentsList: [
      { id: "ad1", user: "cairo_nights", text: "Second slide is everything 🔥", likes: 892, dateLabel: "2d" },
      { id: "ad2", user: "arabic_pop_daily", text: "Swipe through—both frames hit different", likes: 341, dateLabel: "2d" },
    ],
  },
  {
    id: "amr-diab-carousel-2",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/amrDiab/AmrP (2-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/amrDiab/AmrP (2-1).webp",
      "/media/artists/profile-posts/amrDiab/AmrP (2-2).webp",
    ],
    caption: "Another chapter from the road—two more angles, same electric atmosphere.",
    likes: 71900,
    comments: 986,
    location: "Worldwide",
    dateLabel: "1w",
    likedBy: "amrdiab",
    commentsList: [
      { id: "ad3", user: "mediterranean_vibes", text: "The energy in slide 2 😮", likes: 512, dateLabel: "5d" },
      { id: "ad4", user: "fan_el_hadaba", text: "Legend forever", likes: 228, dateLabel: "4d" },
    ],
  },
  {
    id: "amr-diab-post-3",
    mediaType: "image",
    mediaUrl: "/media/artists/profile-posts/amrDiab/AmrP (3-1).webp",
    caption: "One frame from the night—spotlight, crowd, and that timeless voice.",
    likes: 68500,
    comments: 812,
    location: "Worldwide",
    dateLabel: "2w",
    likedBy: "amrdiab",
    commentsList: [
      { id: "ad5", user: "alexandria_skyline", text: "This shot is everything ✨", likes: 624, dateLabel: "1w" },
    ],
  },
  {
    id: "amr-diab-carousel-4",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/amrDiab/AmrP (4-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/amrDiab/AmrP (4-1).webp",
      "/media/artists/profile-posts/amrDiab/AmrP (4-2).webp",
      "/media/artists/profile-posts/amrDiab/AmrP (4-3).mp4",
    ],
    caption: "Two stills, then the full performance—swipe through to the clip.",
    likes: 91200,
    comments: 1402,
    location: "Worldwide",
    dateLabel: "5d",
    likedBy: "amrdiab",
    commentsList: [
      { id: "ad6", user: "cairo_live", text: "Slide 3 hits different every time 🔥", likes: 1104, dateLabel: "4d" },
      { id: "ad7", user: "arabic_hits", text: "The buildup from 1 to 3 is perfect", likes: 421, dateLabel: "3d" },
    ],
  },
  {
    id: "amr-diab-carousel-5",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/amrDiab/AmrP (5-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/amrDiab/AmrP (5-1).webp",
      "/media/artists/profile-posts/amrDiab/AmrP (5-2).webp",
    ],
    caption: "Two more memories from the tour—same stage magic, new angles.",
    likes: 59800,
    comments: 721,
    location: "Worldwide",
    dateLabel: "3w",
    likedBy: "amrdiab",
    commentsList: [
      { id: "ad8", user: "beirut_sound", text: "Second slide 😍", likes: 388, dateLabel: "2w" },
      { id: "ad9", user: "pop_arabia", text: "King of the stage", likes: 256, dateLabel: "2w" },
    ],
  },
];

const STEPHAN_JOLK_GALLERY: ArtistPost[] = [
  {
    id: "stephan-jolk-carousel-1",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/stephanJolk/stephanJolkP (1-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/stephanJolk/stephanJolkP (1-1).webp",
      "/media/artists/profile-posts/stephanJolk/stephanJolkP (1-2).mp4",
    ],
    caption: "Melodic techno · Still frame, then the drop—swipe for the full clip from the floor.",
    likes: 18400,
    comments: 268,
    location: "Worldwide",
    dateLabel: "4d",
    likedBy: "stephanjolk",
    commentsList: [
      { id: "sj1", user: "melodic_techno_eu", text: "That transition into the video 🔊", likes: 412, dateLabel: "3d" },
      { id: "sj2", user: "afterhours_berlin", text: "Opening shot is a vibe", likes: 156, dateLabel: "2d" },
    ],
  },
  {
    id: "stephan-jolk-carousel-2",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/stephanJolk/stephanJolkP (2-1).mp4",
    carouselUrls: [
      "/media/artists/profile-posts/stephanJolk/stephanJolkP (2-1).mp4",
      "/media/artists/profile-posts/stephanJolk/stephanJolkP (2-2).mp4",
      "/media/artists/profile-posts/stephanJolk/stephanJolkP (2-3).mp4",
    ],
    caption: "Three cuts from the set—euphoric synths, tension, and that late-night flow.",
    likes: 22100,
    comments: 302,
    location: "Worldwide",
    dateLabel: "1w",
    likedBy: "stephanjolk",
    commentsList: [
      { id: "sj3", user: "warehouse_sessions", text: "Slide 3 goes hardest", likes: 289, dateLabel: "5d" },
      { id: "sj4", user: "techno_archive", text: "All three angles hit", likes: 134, dateLabel: "4d" },
    ],
  },
  {
    id: "stephan-jolk-carousel-3",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/stephanJolk/stephanJolkP (3-1).mp4",
    carouselUrls: [
      "/media/artists/profile-posts/stephanJolk/stephanJolkP (3-1).mp4",
      "/media/artists/profile-posts/stephanJolk/stephanJolkP (3-2).mp4",
      "/media/artists/profile-posts/stephanJolk/stephanJolkP (3-3).mp4",
    ],
    caption: "Another triptych from the night—swipe through three moments of pure melodic energy.",
    likes: 19600,
    comments: 241,
    location: "Worldwide",
    dateLabel: "2w",
    likedBy: "stephanjolk",
    commentsList: [
      { id: "sj5", user: "festival_circuit", text: "The build across these clips 😮", likes: 198, dateLabel: "1w" },
    ],
  },
];

const ADRIATIQUE_GALLERY: ArtistPost[] = [
  {
    id: "adriatique-carousel-1",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/adriatique/adriatiqueP (1-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/adriatique/adriatiqueP (1-1).webp",
      "/media/artists/profile-posts/adriatique/adriatiqueP (1-2).mp4",
    ],
    caption: "Siamese · Melodic techno from Zurich—still frame, then swipe for the full clip.",
    likes: 22800,
    comments: 312,
    location: "Worldwide",
    dateLabel: "3d",
    likedBy: "adriatique",
    commentsList: [
      { id: "adr1", user: "melodic_floor", text: "That second slide hits 🔊", likes: 512, dateLabel: "2d" },
      { id: "adr2", user: "zurich_nights", text: "Opening shot is unreal", likes: 188, dateLabel: "2d" },
    ],
  },
  {
    id: "adriatique-carousel-2",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/adriatique/adriatiqueP (2-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/adriatique/adriatiqueP (2-1).webp",
      "/media/artists/profile-posts/adriatique/adriatiqueP (2-2).mp4",
      "/media/artists/profile-posts/adriatique/adriatiqueP (2-3).mp4",
    ],
    caption: "One photograph, two angles on the set—grand emotion and drama in every swipe.",
    likes: 25100,
    comments: 356,
    location: "Worldwide",
    dateLabel: "1w",
    likedBy: "adriatique",
    commentsList: [
      { id: "adr3", user: "duo_techno", text: "Slides 2 and 3 are pure tension", likes: 401, dateLabel: "5d" },
      { id: "adr4", user: "afterlife_energy", text: "This trio of frames 😮", likes: 267, dateLabel: "4d" },
    ],
  },
  {
    id: "adriatique-post-3",
    mediaType: "image",
    mediaUrl: "/media/artists/profile-posts/adriatique/adriatiqueP (3-1).webp",
    caption: "One frame—melodic techno distilled; light, crowd, and that Siamese mood.",
    likes: 19600,
    comments: 241,
    location: "Worldwide",
    dateLabel: "2w",
    likedBy: "adriatique",
    commentsList: [
      { id: "adr5", user: "techno_minimal_lb", text: "Sometimes one shot says it all", likes: 334, dateLabel: "1w" },
    ],
  },
  {
    id: "adriatique-carousel-4",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/adriatique/adriatiqueP (4-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/adriatique/adriatiqueP (4-1).webp",
      "/media/artists/profile-posts/adriatique/adriatiqueP (4-2).webp",
      "/media/artists/profile-posts/adriatique/adriatiqueP (4-3).webp",
    ],
    caption: "Three photographs from the same night—three moods, one unforgettable groove.",
    likes: 21400,
    comments: 289,
    location: "Worldwide",
    dateLabel: "5d",
    likedBy: "adriatique",
    commentsList: [
      { id: "adr6", user: "club_photos_eu", text: "Middle slide is my favorite", likes: 276, dateLabel: "4d" },
    ],
  },
  {
    id: "adriatique-carousel-5",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/adriatique/adriatiqueP (5-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/adriatique/adriatiqueP (5-1).webp",
      "/media/artists/profile-posts/adriatique/adriatiqueP (5-2).mp4",
    ],
    caption: "Still, then motion—swipe for the clip from the floor.",
    likes: 18900,
    comments: 255,
    location: "Worldwide",
    dateLabel: "4d",
    likedBy: "adriatique",
    commentsList: [
      { id: "adr7", user: "siamese_sound", text: "Second slide energy 🔥", likes: 198, dateLabel: "3d" },
    ],
  },
];

const JACK_SLEIMAN_GALLERY: ArtistPost[] = [
  {
    id: "jack-sleiman-carousel-1",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/jackSleiman/jackSleimanP (1-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/jackSleiman/jackSleimanP (1-1).webp",
      "/media/artists/profile-posts/jackSleiman/jackSleimanP (1-2).mp4",
      "/media/artists/profile-posts/jackSleiman/jackSleimanP (1-3).mp4",
      "/media/artists/profile-posts/jackSleiman/jackSleimanP (1-4).webp",
    ],
    caption: "Hip hop and mash-up club energy—stills, then two clips, then one more frame from the floor.",
    likes: 14200,
    comments: 198,
    location: "Worldwide",
    dateLabel: "3d",
    likedBy: "jacksleiman",
    commentsList: [
      { id: "js1", user: "club_mashups", text: "The second slide goes hard 🔊", likes: 312, dateLabel: "2d" },
      { id: "js2", user: "beirut_nights", text: "Swipe through all four", likes: 144, dateLabel: "2d" },
    ],
  },
  {
    id: "jack-sleiman-post-2",
    mediaType: "image",
    mediaUrl: "/media/artists/profile-posts/jackSleiman/jackSleimanP (2-1).webp",
    caption: "One shot—lights, crowd, and that crossover DJ vibe.",
    likes: 9800,
    comments: 112,
    location: "Worldwide",
    dateLabel: "1w",
    likedBy: "jacksleiman",
    commentsList: [
      { id: "js3", user: "hiphop_lb", text: "Clean frame", likes: 89, dateLabel: "5d" },
    ],
  },
  {
    id: "jack-sleiman-post-3",
    mediaType: "image",
    mediaUrl: "/media/artists/profile-posts/jackSleiman/jackSleimanP (3-1).webp",
    caption: "From the booth—energy locked in for the next drop.",
    likes: 11500,
    comments: 156,
    location: "Worldwide",
    dateLabel: "2w",
    likedBy: "jacksleiman",
    commentsList: [
      { id: "js4", user: "open_format_djs", text: "This mood 🔥", likes: 201, dateLabel: "1w" },
    ],
  },
];

const RAGHEB_ALAMA_GALLERY: ArtistPost[] = [
  {
    id: "ragheb-alama-carousel-1",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/raghebAlama/raghebAlamaP (1-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/raghebAlama/raghebAlamaP (1-1).webp",
      "/media/artists/profile-posts/raghebAlama/raghebAlamaP (1-2).webp",
      "/media/artists/profile-posts/raghebAlama/raghebAlamaP (1-3).webp",
    ],
    caption: "Arabic pop moments—three frames from the stage: presence, light, and that classic warmth.",
    likes: 28400,
    comments: 412,
    location: "Worldwide",
    dateLabel: "2d",
    likedBy: "raghebalama",
    commentsList: [
      { id: "ra1", user: "arabic_pop_daily", text: "Slide 2 is everything ✨", likes: 612, dateLabel: "1d" },
      { id: "ra2", user: "concert_glow", text: "The energy in these shots", likes: 244, dateLabel: "1d" },
    ],
  },
  {
    id: "ragheb-alama-carousel-2",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/raghebAlama/raghebAlamaP (2-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/raghebAlama/raghebAlamaP (2-1).webp",
      "/media/artists/profile-posts/raghebAlama/raghebAlamaP (2-2).webp",
      "/media/artists/profile-posts/raghebAlama/raghebAlamaP (2-3).webp",
    ],
    caption: "Swipe through three angles—polished production, romantic mood, pure performer instinct.",
    likes: 31200,
    comments: 389,
    location: "Worldwide",
    dateLabel: "4d",
    likedBy: "raghebalama",
    commentsList: [
      { id: "ra3", user: "tarab_nights", text: "This trio of photos 🔥", likes: 401, dateLabel: "3d" },
    ],
  },
  {
    id: "ragheb-alama-post-4",
    mediaType: "image",
    mediaUrl: "/media/artists/profile-posts/raghebAlama/raghebAlamaP (4-1).webp",
    caption: "One frame—spotlight, silhouette, and the melody everyone knows by heart.",
    likes: 22100,
    comments: 267,
    location: "Worldwide",
    dateLabel: "1w",
    likedBy: "raghebalama",
    commentsList: [
      { id: "ra4", user: "stage_photos_mena", text: "Iconic", likes: 198, dateLabel: "5d" },
    ],
  },
  {
    id: "ragheb-alama-carousel-5",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/raghebAlama/raghebAlamaP (5-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/raghebAlama/raghebAlamaP (5-1).webp",
      "/media/artists/profile-posts/raghebAlama/raghebAlamaP (5-2).webp",
      "/media/artists/profile-posts/raghebAlama/raghebAlamaP (5-3).webp",
    ],
    caption: "Three photographs from the same night—romance, rhythm, and crowd sing-alongs.",
    likes: 25600,
    comments: 301,
    location: "Worldwide",
    dateLabel: "4d",
    likedBy: "raghebalama",
    commentsList: [
      { id: "ra5", user: "pop_arabia", text: "Middle slide is my favorite", likes: 276, dateLabel: "3d" },
    ],
  },
  {
    id: "ragheb-alama-post-6",
    mediaType: "image",
    mediaUrl: "/media/artists/profile-posts/raghebAlama/raghebAlamaP (6-1).webp",
    caption: "Closing look—gratitude, warmth, and the lights still dancing.",
    likes: 19800,
    comments: 233,
    location: "Worldwide",
    dateLabel: "2w",
    likedBy: "raghebalama",
    commentsList: [
      { id: "ra6", user: "fans_lebanon", text: "Always a legend", likes: 512, dateLabel: "1w" },
    ],
  },
];

const WAEL_KFOURY_GALLERY: ArtistPost[] = [
  {
    id: "wael-kfoury-carousel-1",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/waelKfoury/waelkfouryP (1-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/waelKfoury/waelkfouryP (1-1).webp",
      "/media/artists/profile-posts/waelKfoury/waelkfouryP (1-2).webp",
    ],
    caption: "Arabic pop · Two frames from the night—romance, spotlight, and that unmistakable voice.",
    likes: 24100,
    comments: 318,
    location: "Worldwide",
    dateLabel: "2d",
    likedBy: "waelkfoury",
    commentsList: [
      { id: "wk1", user: "tarab_lovers", text: "Second slide 😍", likes: 412, dateLabel: "1d" },
      { id: "wk2", user: "arabic_ballads", text: "The glow in these photos", likes: 189, dateLabel: "1d" },
    ],
  },
  {
    id: "wael-kfoury-carousel-2",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/waelKfoury/waelkfouryP (2-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/waelKfoury/waelkfouryP (2-1).webp",
      "/media/artists/profile-posts/waelKfoury/waelkfouryP (2-2).webp",
      "/media/artists/profile-posts/waelKfoury/waelkfouryP (2-3).webp",
    ],
    caption: "Three angles on the performance—emotion in every gesture, crowd singing every word.",
    likes: 26800,
    comments: 356,
    location: "Worldwide",
    dateLabel: "4d",
    likedBy: "waelkfoury",
    commentsList: [
      { id: "wk3", user: "mena_concerts", text: "Swipe through all three 🔥", likes: 501, dateLabel: "3d" },
    ],
  },
  {
    id: "wael-kfoury-post-3",
    mediaType: "image",
    mediaUrl: "/media/artists/profile-posts/waelKfoury/waelkfouryP (3-1).webp",
    caption: "One still—quiet intensity before the next chorus lifts the room.",
    likes: 19200,
    comments: 244,
    location: "Worldwide",
    dateLabel: "1w",
    likedBy: "waelkfoury",
    commentsList: [
      { id: "wk4", user: "pop_mena", text: "This frame hits different", likes: 267, dateLabel: "5d" },
    ],
  },
  {
    id: "wael-kfoury-video-4",
    mediaType: "video",
    mediaUrl: "/media/artists/profile-posts/waelKfoury/waelkfouryP (4-1).mp4",
    caption: "From the show—full clip: lights, band, and that rich vocal take everyone came for.",
    likes: 35400,
    comments: 489,
    location: "Worldwide",
    dateLabel: "3d",
    likedBy: "waelkfoury",
    commentsList: [
      { id: "wk5", user: "live_music_lb", text: "Replayed this five times", likes: 612, dateLabel: "2d" },
    ],
  },
  {
    id: "wael-kfoury-video-5",
    mediaType: "video",
    mediaUrl: "/media/artists/profile-posts/waelKfoury/waelkfouryP (5-1).mp4",
    caption: "Another cut from the same night—ballad energy turning the whole venue into one voice.",
    likes: 32100,
    comments: 445,
    location: "Worldwide",
    dateLabel: "5d",
    likedBy: "waelkfoury",
    commentsList: [
      { id: "wk6", user: "fans_worldwide", text: "Goosebumps", likes: 398, dateLabel: "4d" },
    ],
  },
];

const SAINT_LEVANT_GALLERY: ArtistPost[] = [
  {
    id: "saint-levant-carousel-1",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/saintLevant/saintlevantP(1-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/saintLevant/saintlevantP(1-1).webp",
      "/media/artists/profile-posts/saintLevant/saintlevantP(1-2).mp4",
    ],
    caption: "Alternative R&B · Still frame, then swipe for the full clip—Arabic lyricism and smooth production.",
    likes: 18900,
    comments: 267,
    location: "Worldwide",
    dateLabel: "3d",
    likedBy: "saintlevant",
    commentsList: [
      { id: "sl1", user: "rnb_ar", text: "Second slide hits different 🔊", likes: 412, dateLabel: "2d" },
      { id: "sl2", user: "levant_wave", text: "Opening shot is cold", likes: 156, dateLabel: "2d" },
    ],
  },
  {
    id: "saint-levant-carousel-2",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/saintLevant/saintlevantP(2-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/saintLevant/saintlevantP(2-1).webp",
      "/media/artists/profile-posts/saintLevant/saintlevantP(2-2).mp4",
    ],
    caption: "Another duo—photo first, then the performance clip. Rap cadence and late-night mood.",
    likes: 21400,
    comments: 301,
    location: "Worldwide",
    dateLabel: "5d",
    likedBy: "saintlevant",
    commentsList: [
      { id: "sl3", user: "alt_rnb_daily", text: "That video energy", likes: 289, dateLabel: "4d" },
    ],
  },
  {
    id: "saint-levant-post-3",
    mediaType: "image",
    mediaUrl: "/media/artists/profile-posts/saintLevant/saintlevantP(3-1).webp",
    caption: "One frame—minimal, confident, and ready for the next drop.",
    likes: 16200,
    comments: 198,
    location: "Worldwide",
    dateLabel: "1w",
    likedBy: "saintlevant",
    commentsList: [
      { id: "sl4", user: "studio_aesthetic", text: "This one’s a wallpaper", likes: 134, dateLabel: "5d" },
    ],
  },
];

const MAYA_DIAB_GALLERY: ArtistPost[] = [
  {
    id: "maya-diab-carousel-1",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/mayaDiab/mayadiabP (1-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/mayaDiab/mayadiabP (1-1).webp",
      "/media/artists/profile-posts/mayaDiab/mayadiabP (1-2).webp",
      "/media/artists/profile-posts/mayaDiab/mayadiabP (1-3).webp",
      "/media/artists/profile-posts/mayaDiab/mayadiabP (1-4).webp",
    ],
    caption: "Arabic pop · Four frames from the night—glossy production, stage presence, and that confident vocal shine.",
    likes: 31200,
    comments: 428,
    location: "Worldwide",
    dateLabel: "2d",
    likedBy: "mayadiab",
    commentsList: [
      { id: "md1", user: "arabic_pop_glam", text: "Slide 3 is everything ✨", likes: 612, dateLabel: "1d" },
      { id: "md2", user: "stage_lights_mena", text: "Swipe through all four", likes: 244, dateLabel: "1d" },
    ],
  },
  {
    id: "maya-diab-carousel-2",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/mayaDiab/mayadiabP (2-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/mayaDiab/mayadiabP (2-1).webp",
      "/media/artists/profile-posts/mayaDiab/mayadiabP (2-2).webp",
      "/media/artists/profile-posts/mayaDiab/mayadiabP (2-3).webp",
      "/media/artists/profile-posts/mayaDiab/mayadiabP (2-4).webp",
    ],
    caption: "Another set from the same show—four looks, one unstoppable performer.",
    likes: 28900,
    comments: 391,
    location: "Worldwide",
    dateLabel: "4d",
    likedBy: "mayadiab",
    commentsList: [
      { id: "md3", user: "concert_glow_lb", text: "The energy in these photos 🔥", likes: 401, dateLabel: "3d" },
    ],
  },
  {
    id: "maya-diab-carousel-3",
    mediaType: "carousel",
    mediaUrl: "/media/artists/profile-posts/mayaDiab/mayadiabP (3-1).webp",
    carouselUrls: [
      "/media/artists/profile-posts/mayaDiab/mayadiabP (3-1).webp",
      "/media/artists/profile-posts/mayaDiab/mayadiabP (3-2).webp",
    ],
    caption: "Two shots—modern flair, bold styling, and the crowd right there with her.",
    likes: 25400,
    comments: 336,
    location: "Worldwide",
    dateLabel: "1w",
    likedBy: "mayadiab",
    commentsList: [
      { id: "md4", user: "pop_arabia", text: "Second slide 😍", likes: 298, dateLabel: "5d" },
    ],
  },
];

/**
 * Curated galleries for seeded artists (matches `server/src/seed.js` ids).
 * Uses `artistId` first so the correct gallery loads even if `slug` casing differs from the API.
 */
function getGalleryForArtist(slug?: string | null, artistId?: string | null): ArtistPost[] {
  if (artistId === "a17") return ANYMA_GALLERY;
  if (artistId === "a54") return TIESTO_GALLERY;
  if (artistId === "a77") return HAIFA_WEHBE_GALLERY;
  if (artistId === "a3") return MAYYAS_GALLERY;
  if (artistId === "a28") return HUGEL_GALLERY;
  if (artistId === "a67") return BLACK_COFFEE_GALLERY;
  if (artistId === "a69") return BORIS_BREJCHA_GALLERY;
  if (artistId === "a63") return AMR_DIAB_GALLERY;
  if (artistId === "a97") return STEPHAN_JOLK_GALLERY;
  if (artistId === "a11") return ADRIATIQUE_GALLERY;
  if (artistId === "a79") return JACK_SLEIMAN_GALLERY;
  if (artistId === "a92") return RAGHEB_ALAMA_GALLERY;
  if (artistId === "a101") return WAEL_KFOURY_GALLERY;
  if (artistId === "a94") return SAINT_LEVANT_GALLERY;
  if (artistId === "a87") return MAYA_DIAB_GALLERY;
  const s = slug?.trim().toLowerCase();
  if (s === "tiesto") return TIESTO_GALLERY;
  if (s === "anyma") return ANYMA_GALLERY;
  if (s === "haifa-wehbe") return HAIFA_WEHBE_GALLERY;
  if (s === "mayyas") return MAYYAS_GALLERY;
  if (s === "hugel") return HUGEL_GALLERY;
  if (s === "black-coffee") return BLACK_COFFEE_GALLERY;
  if (s === "boris-brejcha") return BORIS_BREJCHA_GALLERY;
  if (s === "amr-diab") return AMR_DIAB_GALLERY;
  if (s === "stephan-jolk") return STEPHAN_JOLK_GALLERY;
  if (s === "adriatique") return ADRIATIQUE_GALLERY;
  if (s === "jack-sleiman") return JACK_SLEIMAN_GALLERY;
  if (s === "ragheb-alama") return RAGHEB_ALAMA_GALLERY;
  if (s === "wael-kfoury") return WAEL_KFOURY_GALLERY;
  if (s === "saint-levant") return SAINT_LEVANT_GALLERY;
  if (s === "maya-diab") return MAYA_DIAB_GALLERY;
  if (!s) return [];
  return [];
}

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
  const fallbackAvatar = "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400";
  const avatar =
    state?.image && state.image.trim()
      ? state.image.startsWith("http")
        ? state.image
        : `${typeof window !== "undefined" ? window.location.origin : ""}${encodeMediaPath(normalizeArtistImagePath(state.image))}`
      : fallbackAvatar;
  return {
    id,
    name,
    handle: `artist_${id}`,
    avatar,
    bio: "Producer · DJ · Live performer. Creating moments you’ll remember. Book for events & collabs.",
    location: "New York, NY",
    link: "tazaker.com/artists",
    eventsCount: 24,
    followersCount: 12500,
    gallery: getGalleryForArtist(undefined, id),
    notes: MOCK_NOTES,
  };
}

type Tab = "gallery" | "notes";

export default function ArtistProfile() {
  const DESKTOP_BREAKPOINT = 768;
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { dir } = useLanguage();
  const state = location.state as { name?: string; image?: string } | undefined;

  const [profile, setProfile] = useState<ArtistProfileData | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("gallery");
  const [isFollowing, setIsFollowing] = useState(false);
  const [activePost, setActivePost] = useState<ArtistPost | null>(null);
  const [isDesktopViewport, setIsDesktopViewport] = useState(
    typeof window !== "undefined" ? window.innerWidth >= DESKTOP_BREAKPOINT : true
  );
  const [postsNavMenuOpen, setPostsNavMenuOpen] = useState(false);
  const [postsSearchOpen, setPostsSearchOpen] = useState(false);
  const [avatarLightboxOpen, setAvatarLightboxOpen] = useState(false);
  const [isOrganizerLoggedIn, setIsOrganizerLoggedIn] = useState(() => getOrganizerSessionValid());
  const { toast } = useToast();
  const mobileFeedRef = useRef<HTMLDivElement | null>(null);
  const [mobileFeedEl, setMobileFeedEl] = useState<HTMLDivElement | null>(null);
  const mobilePostRefs = useRef<Record<string, HTMLElement | null>>({});

  const goBackToArtists = () => {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }

    navigate("/artists", { state: { restoreFromProfile: true } });
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const mql = window.matchMedia(`(min-width: ${DESKTOP_BREAKPOINT}px)`);
    const onChange = () => setIsDesktopViewport(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    setIsOrganizerLoggedIn(getOrganizerSessionValid());
  }, [activePost]);

  useEffect(() => {
    const sync = () => setIsOrganizerLoggedIn(getOrganizerSessionValid());
    window.addEventListener(ORGANIZER_SESSION_EXPIRED_EVENT, sync);
    window.addEventListener(ORGANIZER_SESSION_STARTED_EVENT, sync);
    return () => {
      window.removeEventListener(ORGANIZER_SESSION_EXPIRED_EVENT, sync);
      window.removeEventListener(ORGANIZER_SESSION_STARTED_EVENT, sync);
    };
  }, []);

  const organizerEmail = typeof window !== "undefined" ? localStorage.getItem("organizerEmail") : null;
  const organizerInitials = getInitialsFromEmail(organizerEmail);

  const handlePostsNavSignOut = () => {
    clearOrganizerSession();
    setIsOrganizerLoggedIn(false);
    setPostsNavMenuOpen(false);
    toast({ title: "Signed out successfully" });
    navigate("/");
  };

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const artist = await apiRequest<{ id: string; name: string; slug: string; imageUrl: string; bio: string; instagramUrl: string | null; instagramHandle: string | null }>(`/artists/${id}`);
        if (cancelled) return;
        const handle = artist.instagramHandle
          ? artist.instagramHandle
          : (artist.instagramUrl
              ? artist.instagramUrl.replace(/^https?:\/\/(www\.)?instagram\.com\/([^/]+)\/?.*$/i, "$2")
              : `artist_${id}`);
        setProfile({
          id: artist.id,
          name: artist.name,
          handle,
          avatar: artist.imageUrl?.startsWith("http")
            ? artist.imageUrl
            : (window.location.origin + encodeMediaPath(normalizeArtistImagePath(artist.imageUrl || ""))),
          bio: artist.bio || "",
          instagramUrl: artist.instagramUrl || undefined,
          eventsCount: 24,
          followersCount: 12500,
          gallery: getGalleryForArtist(artist.slug, artist.id),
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
    } catch {
      void 0;
    }
  };

  /** Mobile feed: scroll so the opened post is the viewport start point; retry until layout is ready */
  useEffect(() => {
    if (!activePost) return;
    const timeouts: ReturnType<typeof setTimeout>[] = [];

    const alignToTarget = () => {
      const container = mobileFeedRef.current;
      const targetPost = mobilePostRefs.current[activePost.id];
      if (!container || !targetPost) return;
      const cRect = container.getBoundingClientRect();
      const tRect = targetPost.getBoundingClientRect();
      const nextTop = container.scrollTop + (tRect.top - cRect.top);
      container.scrollTo({ top: Math.max(0, nextTop), behavior: "auto" });
    };

    alignToTarget();
    requestAnimationFrame(() => requestAnimationFrame(alignToTarget));
    [0, 75, 200, 400].forEach((ms) => {
      timeouts.push(setTimeout(alignToTarget, ms));
    });

    return () => timeouts.forEach(clearTimeout);
  }, [activePost?.id]);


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
        {/* Back arrow: same as organizer profile / login */}
        <button
          type="button"
          onClick={goBackToArtists}
          className={cn(
            "absolute top-[4.25rem] z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/90 hover:bg-white/10 hover:text-white transition-colors md:fixed md:z-40",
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
              {/* Avatar — tap to enlarge with blurred page behind */}
              <div className="flex-shrink-0 mx-auto sm:mx-0">
                <button
                  type="button"
                  onClick={() => setAvatarLightboxOpen(true)}
                  className={cn(
                    "relative block rounded-full overflow-hidden ring-2 ring-white/10",
                    "transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]",
                    "focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                  )}
                  aria-label={`View ${profile.name} profile photo larger`}
                >
                  <OptimizedImg
                    priority
                    src={profile.avatar}
                    alt=""
                    sizes="(max-width: 640px) 96px, 128px"
                    className="block w-24 h-24 sm:w-32 sm:h-32 object-cover"
                  />
                </button>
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
                      @{profile.handle.replace(/^@/, "")}
                    </a>
                  ) : (
                    <>@{profile.handle.replace(/^@/, "")}</>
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
              {profile.gallery.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => setActivePost(post)}
                  className="aspect-square rounded-lg overflow-hidden bg-white/5 cursor-pointer"
                >
                  {post.mediaType === "video" ? (
                    <ArtistProfileVideo
                      src={post.mediaUrl}
                      hlsSrc={post.hlsUrl}
                      srcLow={post.mediaUrlLow}
                      poster={post.posterUrl}
                      variant="thumbnail"
                      className="object-cover"
                    />
                  ) : post.mediaType === "carousel" ? (
                    <div className="relative h-full w-full">
                      {isVideoSlideUrl(getCarouselUrls(post)[0]) ? (
                        <ArtistProfileVideo
                          src={getCarouselUrls(post)[0]}
                          srcLow={post.carouselSlideMeta?.[0]?.srcLow}
                          poster={post.carouselSlideMeta?.[0]?.poster}
                          variant="thumbnail"
                          className="object-cover"
                        />
                      ) : (
                        <RasterWebpPicture
                          src={encodeMediaPath(getCarouselUrls(post)[0])}
                          alt={post.caption}
                          loading="lazy"
                          decoding="async"
                          sizes="33vw"
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      {getCarouselUrls(post).length > 1 && (
                        <div className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded bg-black/55 text-white shadow-sm backdrop-blur-sm">
                          <Layers className="h-3.5 w-3.5" aria-hidden />
                        </div>
                      )}
                    </div>
                  ) : (
                    <RasterWebpPicture
                      src={encodeMediaPath(post.mediaUrl)}
                      alt={post.caption}
                      loading="lazy"
                      decoding="async"
                      sizes="33vw"
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    />
                  )}
                </button>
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
                        <OptimizedImg
                          src={profile.avatar}
                          alt=""
                          sizes="40px"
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
                          <OptimizedImg
                            src={note.image}
                            alt=""
                            sizes="(max-width: 640px) 100vw, 384px"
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
            <button
              type="button"
              onClick={goBackToArtists}
              className="text-white/60 hover:text-white text-sm"
            >
              ← Back to artists
            </button>
          </div>
        </div>
      </div>

      <Dialog open={!!activePost} onOpenChange={(open) => !open && setActivePost(null)}>
        <DialogContent
          hideCloseButton
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="left-0 top-0 !flex !min-h-0 !h-[100dvh] !max-h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 !flex-col !gap-0 rounded-none border-0 bg-[#232323] !p-0 overflow-hidden sm:rounded-none data-[state=open]:animate-none [&>button]:text-white/80 [&>button]:hover:text-white"
        >
          {activePost && (
            <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden">
              <button
                type="button"
                onClick={() => setActivePost(null)}
                className={cn(
                  "absolute z-[60] hidden h-10 w-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white md:flex",
                  dir === "rtl" ? "left-4 top-4" : "right-4 top-4"
                )}
                aria-label="Close post"
              >
                <X className="h-5 w-5" />
              </button>
              <div
                className="flex min-h-0 w-full flex-1 flex-col overflow-hidden md:flex-row md:items-center md:justify-center md:p-6"
                onClick={(e) => {
                  if (!isDesktopViewport) return;
                  if (e.target !== e.currentTarget) return;
                  setActivePost(null);
                }}
              >
              <div
                className="flex min-h-0 w-full flex-1 flex-col overflow-hidden border border-white/10 bg-[#232323] md:grid md:h-[88vh] md:max-h-[88vh] md:max-w-[1180px] md:grid-cols-[1fr_420px] md:rounded-lg md:flex-none"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Mobile: bounded scroll area so posts scroll independently (desktop unchanged) */}
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:hidden">
                  <div className="relative flex h-14 shrink-0 items-center justify-center border-b border-white/10 bg-[#232323] px-2">
                    <button
                      type="button"
                      onClick={() => setActivePost(null)}
                      className={cn(
                        "absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white",
                        dir === "rtl" ? "right-1.5" : "left-1.5"
                      )}
                      aria-label="Close posts"
                    >
                      {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
                    </button>
                    <div className="pointer-events-none max-w-[70%] text-center">
                      <p className="text-white font-semibold text-sm leading-tight">Posts</p>
                      <p className="text-white/60 text-xs leading-tight">{profile.handle}</p>
                    </div>
                    {isOrganizerLoggedIn ? (
                      <button
                        type="button"
                        onClick={() => setPostsNavMenuOpen((v) => !v)}
                        className={cn(
                          "absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-black text-[13px] font-medium text-white transition-colors hover:opacity-90",
                          dir === "rtl" ? "left-1.5" : "right-1.5"
                        )}
                        aria-label="Account menu"
                      >
                        {organizerInitials}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPostsNavMenuOpen((v) => !v)}
                        className={cn(
                          "absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10",
                          dir === "rtl" ? "left-1.5" : "right-1.5"
                        )}
                        aria-label={postsNavMenuOpen ? "Close menu" : "Open menu"}
                      >
                        <span className="flex flex-col items-center justify-center w-5 h-5">
                          <span
                            className={cn(
                              "block h-[1.5px] w-5 rounded-full bg-current transition-all duration-300 ease-out",
                              postsNavMenuOpen ? "translate-y-[3px] rotate-45" : ""
                            )}
                          />
                          <span
                            className={cn(
                              "mt-[4.5px] block h-[1.5px] w-5 rounded-full bg-current transition-all duration-300 ease-out",
                              postsNavMenuOpen ? "-translate-y-[3px] -rotate-45" : ""
                            )}
                          />
                        </span>
                      </button>
                    )}
                  </div>
                  <div
                    ref={(node) => {
                      mobileFeedRef.current = node;
                      setMobileFeedEl(node);
                    }}
                    className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain bg-[#232323] px-2 pb-4 pt-2 touch-pan-y"
                    style={{ WebkitOverflowScrolling: "touch" }}
                  >
                  {profile.gallery.map((post) => (
                    <article
                      key={post.id}
                      ref={(el) => {
                        mobilePostRefs.current[post.id] = el;
                      }}
                      className="mb-3 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-white/10 bg-[#232323] shadow-lg last:mb-0 supports-[content-visibility:auto]:[content-visibility:auto]"
                      onClick={(e) => {
                        const el = e.target as HTMLElement;
                        if (el.closest("button, a, [data-post-media], [data-carousel-root]")) return;
                        setActivePost(post);
                      }}
                    >
                      <div className="px-3 py-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full overflow-hidden ring-1 ring-white/20">
                              <OptimizedImg src={profile.avatar} alt={profile.name} sizes="32px" className="w-full h-full object-cover" />
                            </div>
                            <div>
                              <p className="text-white text-sm font-semibold">{profile.handle}</p>
                              <p className="text-white/60 text-xs">{post.location || profile.location || "Live event"}</p>
                            </div>
                          </div>
                          <button type="button" className="text-white/70 hover:text-white">
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <div className="relative w-full aspect-square bg-[#232323]">
                        {post.mediaType === "video" ? (
                          <div data-post-media className="h-full w-full">
                            <PostMediaPinchZoom resetSignal={post.id} className="h-full w-full">
                              <ArtistProfileVideo
                                src={post.mediaUrl}
                                hlsSrc={post.hlsUrl}
                                srcLow={post.mediaUrlLow}
                                poster={post.posterUrl}
                                variant="player"
                                playWhenVisible
                                intersectionRoot={mobileFeedEl}
                                eagerLoad={activePost?.id === post.id}
                                className="object-cover"
                              />
                            </PostMediaPinchZoom>
                          </div>
                        ) : post.mediaType === "carousel" ? (
                          <div data-carousel-root data-post-media className="h-full w-full overflow-hidden">
                            <ArtistPostCarousel
                              urls={getCarouselUrls(post)}
                              alt={post.caption}
                              objectFit="cover"
                              className="h-full"
                              videoIntersectionRoot={mobileFeedEl}
                              videoSlideMeta={post.carouselSlideMeta}
                            />
                          </div>
                        ) : (
                          <PostMediaPinchZoom resetSignal={post.id} className="h-full w-full">
                            <RasterWebpPicture
                              src={encodeMediaPath(post.mediaUrl)}
                              alt={post.caption}
                              sizes="100vw"
                              className="h-full w-full object-cover"
                            />
                          </PostMediaPinchZoom>
                        )}
                      </div>
                      <div className="px-3 pt-3 pb-6">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4 text-white">
                            <button type="button" className="hover:text-white/80">
                              <Heart className="h-7 w-7" />
                            </button>
                            <button type="button" className="hover:text-white/80">
                              <MessageCircle className="h-7 w-7" />
                            </button>
                            <button type="button" className="hover:text-white/80">
                              <Share2 className="h-7 w-7" />
                            </button>
                          </div>
                          <button type="button" className="hover:text-white/80 text-white">
                            <Bookmark className="h-7 w-7" />
                          </button>
                        </div>
                        <p className="text-white text-sm font-semibold mt-3">
                          {post.likes.toLocaleString()} likes
                        </p>
                        <p className="text-white/90 text-[15px] mt-2 leading-snug">
                          <span className="font-semibold mr-2">{profile.handle}</span>
                          {post.caption}
                        </p>
                        <p className="text-white/60 text-sm mt-2">
                          View all {post.comments.toLocaleString()} comments
                        </p>
                        <p className="text-white/45 text-xs mt-2 uppercase tracking-wide">
                          {post.dateLabel || "2d"} ago
                        </p>
                      </div>
                    </article>
                  ))}
                  </div>
                </div>

                {isDesktopViewport && (
                <div className="hidden min-h-0 bg-[#232323] md:flex md:min-h-0 md:items-center md:justify-center">
                  {activePost.mediaType === "video" ? (
                    <ArtistProfileVideo
                      key={activePost.id}
                      src={activePost.mediaUrl}
                      hlsSrc={activePost.hlsUrl}
                      srcLow={activePost.mediaUrlLow}
                      poster={activePost.posterUrl}
                      variant="player"
                      className="object-contain"
                    />
                  ) : activePost.mediaType === "carousel" ? (
                    <div
                      data-carousel-root
                      className="flex h-full min-h-0 w-full max-w-full items-stretch justify-center p-2 md:max-h-[88vh]"
                    >
                      <ArtistPostCarousel
                        key={activePost.id}
                        urls={getCarouselUrls(activePost)}
                        alt={activePost.caption}
                        objectFit="contain"
                        className="max-h-[min(88vh,100%)] w-full flex-1"
                        videoSlideMeta={activePost.carouselSlideMeta}
                      />
                    </div>
                  ) : (
                    <RasterWebpPicture
                      src={encodeMediaPath(activePost.mediaUrl)}
                      alt={activePost.caption}
                      priority
                      sizes="(max-width: 900px) 100vw, min(88vh, 900px)"
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
                )}
                {isDesktopViewport && (
                <div className="hidden md:flex flex-col min-h-0 bg-[#232323]">
                  <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full overflow-hidden ring-1 ring-white/15">
                        <OptimizedImg src={profile.avatar} alt={profile.name} sizes="36px" className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm text-white font-semibold leading-tight">{profile.handle}</p>
                        <p className="text-xs text-white/55 truncate">{activePost.location || profile.location || "Live event"}</p>
                      </div>
                    </div>
                    <button type="button" className="text-white/70 hover:text-white">
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-full overflow-hidden ring-1 ring-white/15 shrink-0">
                        <OptimizedImg src={profile.avatar} alt={profile.name} sizes="32px" className="w-full h-full object-cover" />
                      </div>
                      <div className="text-sm text-white/90">
                        <span className="font-semibold text-white mr-2">{profile.handle}</span>
                        <span>{activePost.caption}</span>
                        <p className="text-xs text-white/45 mt-1">{activePost.dateLabel || "2d"}</p>
                      </div>
                    </div>

                    {(activePost.commentsList || []).map((c) => (
                      <div key={c.id} className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full overflow-hidden ring-1 ring-white/10 shrink-0 bg-white/5" />
                        <div className="min-w-0 flex-1 text-sm text-white/90">
                          <p>
                            <span className="font-semibold text-white mr-2">@{c.user}</span>
                            {c.text}
                          </p>
                          <p className="text-xs text-white/45 mt-1">
                            {c.dateLabel || "2d"} {typeof c.likes === "number" ? `  ·  ${c.likes} likes` : ""}
                          </p>
                        </div>
                        <button type="button" className="text-white/45 hover:text-white/80">
                          <Heart className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-white/10 px-4 py-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4 text-white">
                        <button type="button" className="hover:text-white/80">
                          <Heart className="h-6 w-6" />
                        </button>
                        <button type="button" className="hover:text-white/80">
                          <MessageCircle className="h-6 w-6" />
                        </button>
                        <button type="button" className="hover:text-white/80">
                          <Share2 className="h-6 w-6" />
                        </button>
                      </div>
                      <button type="button" className="hover:text-white/80 text-white">
                        <Bookmark className="h-6 w-6" />
                      </button>
                    </div>
                    <p className="text-sm text-white mt-3">
                      Liked by <span className="font-semibold">{activePost.likedBy || "musiclover"}</span> and{" "}
                      <span className="font-semibold">{activePost.likes.toLocaleString()} others</span>
                    </p>
                    <p className="text-xs text-white/50 mt-2">{activePost.dateLabel || "2d"} ago</p>
                  </div>

                  <div className="border-t border-white/10 px-4 py-3 flex items-center gap-3">
                    <Smile className="h-5 w-5 text-white/70" />
                    <input
                      type="text"
                      placeholder="Add a comment..."
                      className="flex-1 bg-transparent text-sm text-white placeholder:text-white/50 outline-none"
                    />
                    <button type="button" className="text-sm font-medium text-[#8ab4ff] hover:opacity-90">
                      Post
                    </button>
                  </div>
                </div>
                )}
              </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={avatarLightboxOpen} onOpenChange={setAvatarLightboxOpen}>
        <DialogContent
          overlayClassName="z-[100] bg-black/35 backdrop-blur-xl backdrop-saturate-150"
          className={cn(
            "z-[101] max-h-[90vh] w-[min(92vw,28rem)] max-w-[min(92vw,28rem)] gap-0 border-0 bg-transparent p-0 shadow-none",
            "[&>button]:text-white [&>button]:opacity-90 [&>button]:hover:bg-white/10 [&>button]:hover:opacity-100"
          )}
        >
          <DialogTitle className="sr-only">{profile.name} — profile photo</DialogTitle>
          <div className="aspect-square w-full overflow-hidden rounded-full ring-2 ring-white/25 shadow-2xl">
            <OptimizedImg
              priority
              src={profile.avatar}
              alt=""
              sizes="min(92vw, 28rem)"
              className="h-full w-full object-cover"
            />
          </div>
        </DialogContent>
      </Dialog>

      <FullScreenSearch isOpen={postsSearchOpen} onClose={() => setPostsSearchOpen(false)} />
      <AccountMenuOverlay
        isOpen={postsNavMenuOpen}
        onClose={() => setPostsNavMenuOpen(false)}
        isOrganizerLoggedIn={isOrganizerLoggedIn}
        onSignOut={handlePostsNavSignOut}
        onSearchClick={() => setPostsSearchOpen(true)}
      />

      <Footer />
    </div>
  );
}
