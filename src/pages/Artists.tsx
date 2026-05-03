import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { Link } from "@/components/RouterLink";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
import { apiRequest } from "@/services/api";
import { useLanguage } from "@/contexts/LanguageContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { RasterWebpPicture } from "@/components/OptimizedImg";
import { cn, encodeMediaPath, normalizeArtistImagePath } from "@/lib/utils";

interface Artist {
  id: string;
  name: string;
  slug: string;
  imageUrl: string;
  bio: string | null;
  genre: string | null;
  /** Lower sorts first (matches API: Tiësto / Anyma / Haifa use negatives). */
  priority?: number | null;
  instagramUrl?: string | null;
  instagramHandle?: string | null;
}

const INITIAL_DESKTOP = 15;
const INITIAL_MOBILE = 16;
const LOAD_MORE_DESKTOP = 15;
const LOAD_MORE_MOBILE = 16;
/** Max artists loaded and shown on this page (API may return more; we cap client-side). */
const MAX_ARTISTS_ON_PAGE = 100;
const ARTISTS_PAGE_STATE_KEY = "tazaker_artists_page_state";

/** True when the user hit refresh (F5 / pull-to-refresh); RR still reports `POP` on full load. */
function isDocumentReload(): boolean {
  const nav = performance.getEntriesByType?.("navigation")?.[0] as PerformanceNavigationTiming | undefined;
  return nav?.type === "reload";
}

interface ArtistsPageState {
  searchQuery: string;
  visibleCount: number;
  scrollY: number;
}

export default function Artists() {
  const [artists, setArtists] = useState<Artist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const isMobile = useIsMobile();
  const initialCount = isMobile ? INITIAL_MOBILE : INITIAL_DESKTOP;
  const loadMoreCount = isMobile ? LOAD_MORE_MOBILE : LOAD_MORE_DESKTOP;
  const [visibleCount, setVisibleCount] = useState(INITIAL_DESKTOP);
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const { t, dir } = useLanguage();
  const restoreStateRef = useRef<ArtistsPageState | null>(null);
  const skipVisibleResetRef = useRef(false);
  const hasRestoredScrollRef = useRef(false);

  useLayoutEffect(() => {
    const restoreFromProfile = (
      location.state as { restoreFromProfile?: boolean } | null
    )?.restoreFromProfile;
    const reloaded = isDocumentReload();
    if (reloaded) {
      try {
        sessionStorage.removeItem(ARTISTS_PAGE_STATE_KEY);
      } catch {
        /* ignore */
      }
    }
    const shouldRestore =
      !reloaded && (navigationType === "POP" || restoreFromProfile);

    if (!shouldRestore) {
      window.scrollTo(0, 0);
      return;
    }

    try {
      const rawState = sessionStorage.getItem(ARTISTS_PAGE_STATE_KEY);
      if (!rawState) {
        window.scrollTo(0, 0);
        return;
      }

      const savedState = JSON.parse(rawState) as Partial<ArtistsPageState>;
      restoreStateRef.current = {
        searchQuery: savedState.searchQuery ?? "",
        visibleCount: Math.max(initialCount, savedState.visibleCount ?? initialCount),
        scrollY: Math.max(0, savedState.scrollY ?? 0),
      };
      skipVisibleResetRef.current = true;
      setSearchQuery(restoreStateRef.current.searchQuery);
      setVisibleCount(restoreStateRef.current.visibleCount);
    } catch {
      sessionStorage.removeItem(ARTISTS_PAGE_STATE_KEY);
    }
  }, [initialCount, location.state, navigationType]);

  useEffect(() => {
    fetchArtists();
  }, []);

  useEffect(() => {
    if (skipVisibleResetRef.current) {
      skipVisibleResetRef.current = false;
      return;
    }
    setVisibleCount(initialCount);
  }, [searchQuery, initialCount]);

  const fetchArtists = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiRequest<Artist[]>("/artists");
      const list = Array.isArray(data) ? data : [];
      // Same order as API: priority ASC, then name (defensive if proxy/cache reorders)
      const sorted = [...list].sort((a, b) => {
        const pa = a.priority ?? 0;
        const pb = b.priority ?? 0;
        if (pa !== pb) return pa - pb;
        return (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" });
      });
      setArtists(sorted.slice(0, MAX_ARTISTS_ON_PAGE));
    } catch (err) {
      setArtists([]);
      setError(err instanceof Error ? err.message : "Failed to load artists");
    } finally {
      setLoading(false);
    }
  };

  const filteredArtists = artists.filter((artist) =>
    artist.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const displayedArtists = filteredArtists.slice(0, visibleCount);
  const hasMore = visibleCount < filteredArtists.length;
  const showLessVisible = visibleCount > initialCount;

  useEffect(() => {
    if (loading || hasRestoredScrollRef.current || !restoreStateRef.current) return;

    const { scrollY } = restoreStateRef.current;
    hasRestoredScrollRef.current = true;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.scrollTo({ top: scrollY, behavior: "auto" });
        sessionStorage.removeItem(ARTISTS_PAGE_STATE_KEY);
      });
    });
  }, [displayedArtists.length, loading]);

  const handleShowMore = () => {
    setVisibleCount((c) => Math.min(c + loadMoreCount, filteredArtists.length));
  };

  const handleShowLess = () => {
    setVisibleCount(initialCount);
    // Scroll to top after React reflows so mobile reliably lands at top
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (isMobile) {
          document.documentElement.scrollTop = 0;
          document.body.scrollTop = 0;
          window.scrollTo(0, 0);
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    });
  };

  const persistPageState = () => {
    try {
      const state: ArtistsPageState = {
        searchQuery,
        visibleCount,
        scrollY: window.scrollY,
      };
      sessionStorage.setItem(ARTISTS_PAGE_STATE_KEY, JSON.stringify(state));
    } catch {
      void 0;
    }
  };

  return (
    <div className="min-h-screen bg-black">
      <Navigation solidBackground logoSrc="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png" />
      <div
        className="event-detail-nav-neon-sun event-detail-nav-neon-sun--explore event-detail-nav-neon-sun--pulse pointer-events-none fixed top-0 z-[49] hidden lg:block"
        aria-hidden
      />

      <div className="relative z-0 pb-12 pt-24 md:pt-20">
        {/* Mobile: same as before — tight under nav, scrolls with page (not in document flow) */}
        <button
          type="button"
          onClick={() => navigate("/")}
          className={cn(
            "absolute top-[4.25rem] z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white md:hidden",
            dir === "rtl" ? "right-4 left-auto" : "left-4",
          )}
          aria-label="Go back"
        >
          {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>
        <div className="container mx-auto px-4 pt-6 md:pt-1">
          {/* Same max width as the card grid so search + headings line up with the tiles */}
          <div className="mx-auto max-w-6xl space-y-6 md:space-y-7">
            <div className="flex flex-col gap-2 md:gap-3">
              <div
                className={cn(
                  "hidden w-full md:flex",
                  dir === "rtl" ? "justify-end" : "justify-start",
                )}
              >
                <button
                  type="button"
                  onClick={() => navigate("/")}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white"
                  aria-label="Go back"
                >
                  {dir === "rtl" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
                </button>
              </div>
              {/* Header */}
              <header className="space-y-2 md:space-y-2.5">
                <h1 className="text-4xl font-heading font-bold text-white text-balance">
                  {t("artists.pageTitle")}
                </h1>
                <p className="max-w-2xl text-[15px] leading-relaxed text-white/70 md:text-base">
                  {t("artists.subtitle")}
                </p>
              </header>
            </div>

            {/* Search — full width of the cards column (max-w-6xl) */}
            <div className="glass-card explore-filters-shell rounded-xl border border-white/10 p-4">
              <div className="explore-search-field-wrap relative">
                <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-white/50" aria-hidden />
                <Input
                  placeholder={t("artists.searchPlaceholder")}
                  aria-label={t("artists.searchPlaceholder")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="border-white/10 bg-white/5 pl-10 text-white placeholder:text-white/40"
                />
              </div>
            </div>

          {/* Results — artist cards with name and image from DB */}
          {error ? (
            <div className="text-center py-12">
              <p className="text-white/70 text-lg">{error}</p>
              <p className="text-white/50 text-sm mt-2">Ensure the API server is running and MySQL is connected.</p>
              <Button onClick={() => fetchArtists()} className="mt-4" variant="outline">
                Retry
              </Button>
            </div>
          ) : loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-5 lg:grid-cols-5 lg:gap-6">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div key={i} className="flex flex-col items-center">
                  <div className="w-full aspect-[2/3] max-w-[200px] mx-auto rounded-xl sm:rounded-2xl bg-white/10 animate-pulse" />
                  <div className="mt-2 h-4 w-20 bg-white/10 rounded animate-pulse" />
                  <div className="mt-1 h-3 w-16 bg-white/5 rounded animate-pulse" />
                </div>
              ))}
            </div>
          ) : filteredArtists.length > 0 ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-5 lg:grid-cols-5 lg:gap-6">
                {displayedArtists.map((artist, index) => (
                  <Link
                    key={artist.id}
                    to={`/artists/${artist.id}`}
                    state={{ name: artist.name, image: artist.imageUrl }}
                    onClick={persistPageState}
                    className="group block min-w-0"
                  >
                    <div className="relative w-full aspect-[2/3] max-w-[200px] mx-auto rounded-xl sm:rounded-2xl overflow-hidden transition-all duration-500">
                      <div className="absolute inset-0 rounded-2xl border border-white/10 group-hover:border-primary z-10 pointer-events-none transition-colors duration-300" />
                      <RasterWebpPicture
                        src={
                          !artist.imageUrl
                            ? ""
                            : (() => {
                                const normalized = normalizeArtistImagePath(artist.imageUrl);
                                return normalized.startsWith("http")
                                  ? normalized
                                  : encodeMediaPath(normalized);
                              })()
                        }
                        alt={artist.name}
                        width={400}
                        height={600}
                        sizes="(max-width: 640px) 45vw, 200px"
                        loading={index < 10 ? "eager" : "lazy"}
                        decoding="async"
                        fetchPriority={index < 8 ? "high" : "low"}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-end p-3 sm:p-4 z-10">
                        <p className="text-white font-semibold text-[14px] sm:text-[15px] text-center line-clamp-2">
                          {artist.name}
                        </p>
                        {artist.genre && (
                          <p className="text-zinc-300 text-[12px] sm:text-[13px] font-medium text-center mt-1 truncate w-full">
                            {artist.genre}
                          </p>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
              {(hasMore || showLessVisible) && (
                <div className="flex flex-wrap justify-center gap-3">
                  {showLessVisible && (
                    <button
                      type="button"
                      onClick={handleShowLess}
                      className="px-6 py-3 rounded-full text-sm font-medium text-white/90 bg-white/10 border border-white/20 shadow-md hover:bg-white/15 transition-all duration-300"
                    >
                      {t("common.showLess")}
                    </button>
                  )}
                  {hasMore && (
                    <Button
                      type="button"
                      variant="rustGradient"
                      onClick={handleShowMore}
                      className="px-6 py-3"
                    >
                      {t("common.showMore")}
                    </Button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-12">
              <p className="text-white/70 text-lg">
                {t("artists.noResults")}
              </p>
              <Button
                onClick={() => setSearchQuery("")}
                className="mt-4"
                variant="outline"
              >
                {t("artists.clearFilters")}
              </Button>
            </div>
          )}
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
