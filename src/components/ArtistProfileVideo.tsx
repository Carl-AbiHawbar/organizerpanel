import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type MutableRefObject,
} from "react";
import { Volume2, VolumeX } from "lucide-react";
import { cn, encodeMediaPath } from "@/lib/utils";

export interface ArtistProfileVideoProps {
  /** Full-quality progressive URL (mp4); also used as fallback if HLS fails */
  src: string;
  /** HLS master playlist (.m3u8) — locks to lowest rung until stream can play through, then adaptive */
  hlsSrc?: string;
  /** Low-bitrate mp4 first; upgrades to `src` only after the low file can play through (fully-buffered style) */
  srcLow?: string;
  /** Optional first-frame / thumbnail image while `src` loads (lighter than decoding video) */
  poster?: string;
  className?: string;
  /** Grid: silent preview. Player: sound on by default; mute only via corner button */
  variant: "thumbnail" | "player";
  /**
   * When true (player only): play only when ~80% of the video is inside the feed scrollport; pause when less is visible
   * (so the next post stays paused until you scroll it mostly into view).
   */
  playWhenVisible?: boolean;
  /**
   * Scroll container for `playWhenVisible` (the element with `overflow-y: auto`). When set, visibility is measured
   * against this region so pausing when scrolling away works reliably inside nested scrollers.
   */
  intersectionRoot?: HTMLElement | null;
  /** Force immediate source attach (used for the post the user just opened). */
  eagerLoad?: boolean;
  /**
   * When set (e.g. in-post carousel), this ref holds the user’s mute choice across slide changes.
   * New videos try unmuted unless the ref is true (user muted via the control).
   */
  mutePreferenceRef?: MutableRefObject<boolean>;
}

function canUseNativeHls(video: HTMLVideoElement): boolean {
  return (
    video.canPlayType("application/vnd.apple.mpegurl") !== "" ||
    video.canPlayType("application/x-mpegURL") !== ""
  );
}

/** HLS.js: start extremely conservative so the first frames use the lowest rung; ramp slowly after unlock. */
const HLS_START_CONFIG = {
  startLevel: 0,
  capLevelToPlayerSize: true,
  abrEwmaDefaultEstimate: 35_000,
  abrEwmaSlowVoD: 22,
  abrEwmaFastVoD: 4,
  enableWorker: true,
  backBufferLength: 30,
} as const;

/** Tighter buffers for grid / scroll-feed players so decode + memory stay UI-friendly */
const HLS_FEED_CONFIG = {
  ...HLS_START_CONFIG,
  maxBufferLength: 14,
  maxMaxBufferLength: 28,
  backBufferLength: 12,
} as const;

function ArtistProfileVideoInner({
  src,
  hlsSrc,
  srcLow,
  poster,
  className,
  variant,
  playWhenVisible = false,
  intersectionRoot = null,
  eagerLoad = false,
  mutePreferenceRef,
}: ArtistProfileVideoProps) {
  const safeSrc = encodeMediaPath(src.trim());
  const safeHls = hlsSrc?.trim() ? encodeMediaPath(hlsSrc.trim()) : undefined;
  const safeLow = srcLow?.trim() ? encodeMediaPath(srcLow.trim()) : undefined;
  const safePoster = poster?.trim() ? encodeMediaPath(poster.trim()) : undefined;

  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<{ destroy: () => void } | null>(null);
  const upgradedRef = useRef(false);
  const userPausedRef = useRef(false);
  /** Synced by IntersectionObserver when playWhenVisible — blocks tryPlay after scroll-away */
  const feedInViewRef = useRef(false);
  /** One-time bootstrap for the post the user just opened; disabled right after first play attempt. */
  const initialOutOfViewPlayRef = useRef(false);
  /** Sticky per-post choice: if user muted manually, keep muted on future visibility enters. */
  const userForcedMutedRef = useRef(false);
  /** Player only: false = sound on; true = muted (only changed via our button, or autoplay policy fallback). */
  const [audioMuted, setAudioMuted] = useState(() =>
    variant === "thumbnail" ? true : (mutePreferenceRef?.current ?? false)
  );

  /**
   * Defer attaching media until near the viewport so we don’t spin up N× HLS / demuxers for off-screen tiles
   * (major win for gallery grid + mobile feed scroll performance).
   */
  // Keep lazy attachment for grid thumbnails only.
  // Player posts attach media immediately so opening from any post index works reliably.
  const deferMediaLoading = variant === "thumbnail";
  const [shouldLoadMedia, setShouldLoadMedia] = useState(
    () => eagerLoad || !deferMediaLoading
  );

  useEffect(() => {
    if (eagerLoad) setShouldLoadMedia(true);
  }, [eagerLoad]);

  useEffect(() => {
    initialOutOfViewPlayRef.current = eagerLoad;
  }, [eagerLoad, safeSrc, safeHls, safeLow]);

  const applyMutedToElement = useCallback(
    (el: HTMLVideoElement, muted: boolean) => {
      el.muted = muted;
      if (muted) el.setAttribute("muted", "");
      else el.removeAttribute("muted");
    },
    []
  );

  /** Carousel: keep `userForcedMutedRef` aligned with shared mute preference when the slide mounts. */
  useLayoutEffect(() => {
    if (variant !== "player" || !mutePreferenceRef) return;
    userForcedMutedRef.current = mutePreferenceRef.current;
  }, [variant, mutePreferenceRef, safeSrc, safeHls, safeLow]);

  const tryPlay = useCallback(() => {
    const el = videoRef.current;
    if (!el || userPausedRef.current) return;
    if (playWhenVisible && !intersectionRoot) return;
    // One-time bootstrap: let the clicked post start immediately before first IO settles.
    // After this single attempt, strict visibility gating is enforced.
    const allowInitialOutOfViewPlay = playWhenVisible && initialOutOfViewPlayRef.current;
    if (playWhenVisible && !feedInViewRef.current && !allowInitialOutOfViewPlay) return;
    if (allowInitialOutOfViewPlay) initialOutOfViewPlayRef.current = false;

    const p = el.play();
    if (p === undefined || typeof p.catch !== "function") return;

    p.catch(() => {
      /** Most browsers block unmuted autoplay until a user gesture; fall back to muted playback. */
      if (variant === "player" && !el.muted) {
        applyMutedToElement(el, true);
        setAudioMuted(true);
        void el.play().catch(() => {});
      }
    });
  }, [variant, playWhenVisible, intersectionRoot, applyMutedToElement]);

  /** Inline playback (required on iOS); thumbnails stay muted in DOM. */
  useLayoutEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.playsInline = true;
    el.setAttribute("playsinline", "");
    el.setAttribute("webkit-playsinline", "");
    if (variant === "thumbnail") {
      applyMutedToElement(el, true);
    }
  }, [safeSrc, safeHls, safeLow, variant, applyMutedToElement]);

  /** Mobile feed: start loading when the post is approaching the scrollport (before the 80% “focus” rule). */
  useEffect(() => {
    if (variant !== "player" || !playWhenVisible) return;
    const el = videoRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[0];
        if (e?.isIntersecting) setShouldLoadMedia(true);
      },
      {
        root: intersectionRoot ?? null,
        rootMargin: "280px 0px 280px 0px",
        threshold: 0,
      }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [variant, playWhenVisible, intersectionRoot]);

  /** HLS + progressive sources */
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    if (!shouldLoadMedia) {
      hlsRef.current?.destroy();
      hlsRef.current = null;
      upgradedRef.current = false;
      el.removeAttribute("src");
      el.load();
      return () => {
        hlsRef.current?.destroy();
        hlsRef.current = null;
      };
    }

    upgradedRef.current = false;
    let cancelled = false;
    let upgradeTimeoutId: ReturnType<typeof setTimeout> | undefined;
    let hlsUnlockFallbackId: ReturnType<typeof setTimeout> | undefined;
    let hlsUnlockOnCanPlayThrough: (() => void) | null = null;
    let canPlayThroughHandler: (() => void) | null = null;

    const teardownHls = () => {
      hlsRef.current?.destroy();
      hlsRef.current = null;
    };

    const master = safeHls;
    const low = safeLow;
    const high = safeSrc;

    teardownHls();
    el.removeAttribute("src");
    el.load();

    const run = async () => {
      if (cancelled) return;

      if (master) {
        if (canUseNativeHls(el)) {
          el.src = master;
          return;
        }

        try {
          const { default: Hls } = await import("hls.js");
          if (cancelled) return;

          if (Hls.isSupported()) {
            const hlsOpts = deferMediaLoading ? HLS_FEED_CONFIG : HLS_START_CONFIG;
            const hls = new Hls({ ...hlsOpts });
            hls.loadSource(master);
            hls.attachMedia(el);
            hlsRef.current = hls;

            hls.on(Hls.Events.MANIFEST_PARSED, () => {
              hls.loadLevel = 0;
            });

            const unlockHlsQuality = () => {
              if (hlsUnlockOnCanPlayThrough) {
                el.removeEventListener("canplaythrough", hlsUnlockOnCanPlayThrough);
                hlsUnlockOnCanPlayThrough = null;
              }
              if (hlsUnlockFallbackId !== undefined) {
                clearTimeout(hlsUnlockFallbackId);
                hlsUnlockFallbackId = undefined;
              }
              if (cancelled || !hlsRef.current) return;
              hls.loadLevel = -1;
            };

            hlsUnlockOnCanPlayThrough = () => {
              unlockHlsQuality();
            };
            el.addEventListener("canplaythrough", hlsUnlockOnCanPlayThrough);

            hlsUnlockFallbackId = setTimeout(() => {
              if (!cancelled && hlsRef.current) unlockHlsQuality();
            }, 18_000);

            hls.on(Hls.Events.ERROR, (_, data) => {
              if (!data.fatal) return;
              hls.destroy();
              hlsRef.current = null;
              if (hlsUnlockOnCanPlayThrough) {
                el.removeEventListener("canplaythrough", hlsUnlockOnCanPlayThrough);
                hlsUnlockOnCanPlayThrough = null;
              }
              if (hlsUnlockFallbackId !== undefined) clearTimeout(hlsUnlockFallbackId);
              if (high) el.src = high;
            });
            return;
          }
        } catch {
          /* fall through to mp4 */
        }

        if (high) el.src = high;
        return;
      }

      if (low && low !== high) {
        el.src = low;

        const upgradeToHigh = () => {
          if (cancelled || upgradedRef.current) return;
          upgradedRef.current = true;
          if (canPlayThroughHandler) {
            el.removeEventListener("canplaythrough", canPlayThroughHandler);
            canPlayThroughHandler = null;
          }
          if (upgradeTimeoutId !== undefined) {
            clearTimeout(upgradeTimeoutId);
            upgradeTimeoutId = undefined;
          }
          const t = el.currentTime;
          const wasPaused = el.paused;
          el.src = high;
          el.load();

          let highSwitchDone = false;
          const finishHighQuality = () => {
            if (highSwitchDone) return;
            highSwitchDone = true;
            el.removeEventListener("canplaythrough", finishHighQuality);
            el.removeEventListener("loadeddata", finishHighQuality);
            if (highFallbackId !== undefined) clearTimeout(highFallbackId);
            try {
              if (t > 0 && Number.isFinite(t)) el.currentTime = Math.min(t, el.duration || t);
            } catch {
              /* ignore */
            }
            if (!wasPaused) tryPlay();
          };
          el.addEventListener("canplaythrough", finishHighQuality);
          el.addEventListener("loadeddata", finishHighQuality);
          const highFallbackId = setTimeout(() => finishHighQuality(), 15_000);
        };

        canPlayThroughHandler = () => {
          if (canPlayThroughHandler) {
            el.removeEventListener("canplaythrough", canPlayThroughHandler);
            canPlayThroughHandler = null;
          }
          upgradeToHigh();
        };
        el.addEventListener("canplaythrough", canPlayThroughHandler);

        upgradeTimeoutId = setTimeout(() => {
          if (!upgradedRef.current) upgradeToHigh();
        }, 14_000);

        return;
      }

      if (high) el.src = high;
    };

    void run();

    return () => {
      cancelled = true;
      if (upgradeTimeoutId !== undefined) clearTimeout(upgradeTimeoutId);
      if (hlsUnlockFallbackId !== undefined) clearTimeout(hlsUnlockFallbackId);
      if (hlsUnlockOnCanPlayThrough) el.removeEventListener("canplaythrough", hlsUnlockOnCanPlayThrough);
      if (canPlayThroughHandler) el.removeEventListener("canplaythrough", canPlayThroughHandler);
      teardownHls();
    };
  }, [shouldLoadMedia, deferMediaLoading, safeSrc, safeHls, safeLow, tryPlay]);

  /**
   * Player: after `load()` / source swap (HLS + progressive), some browsers reset `muted` before
   * React re-renders. Re-apply toolbar state on media-ready and whenever it changes.
   */
  useEffect(() => {
    const el = videoRef.current;
    if (!el || variant !== "player") return;
    const sync = () => applyMutedToElement(el, audioMuted);
    sync();
    el.addEventListener("loadeddata", sync);
    el.addEventListener("canplay", sync);
    return () => {
      el.removeEventListener("loadeddata", sync);
      el.removeEventListener("canplay", sync);
    };
  }, [audioMuted, variant, safeSrc, safeHls, safeLow, applyMutedToElement]);

  /** New asset: non-carousel resets to unmuted; carousel follows shared mute preference */
  useEffect(() => {
    if (variant !== "player") return;
    if (mutePreferenceRef) {
      setAudioMuted(mutePreferenceRef.current);
      userForcedMutedRef.current = mutePreferenceRef.current;
    } else {
      setAudioMuted(false);
      userForcedMutedRef.current = false;
    }
  }, [safeSrc, safeHls, safeLow, variant, mutePreferenceRef]);

  /** loop + autoplay; thumbnail uses visibility; player respects user pause */
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    userPausedRef.current = false;
    el.loop = true;

    if (variant === "thumbnail") {
      applyMutedToElement(el, true);
      el.preload = shouldLoadMedia ? "metadata" : "none";

      const observer = new IntersectionObserver(
        (entries) => {
          const v = entries[0];
          if (!v) return;
          if (v.isIntersecting) {
            setShouldLoadMedia(true);
            applyMutedToElement(el, true);
            tryPlay();
          } else {
            el.pause();
            userPausedRef.current = false;
          }
        },
        { root: null, threshold: 0.3, rootMargin: "120px 0px 120px 0px" }
      );
      observer.observe(el);

      const onReady = () => tryPlay();
      el.addEventListener("loadeddata", onReady);
      return () => {
        observer.disconnect();
        el.removeEventListener("loadeddata", onReady);
      };
    }

    /** Mobile scroll feed: play only when ≥80% of the video is visible in the scrollport (next post stays paused until scrolled in) */
    if (variant === "player" && playWhenVisible) {
      if (!intersectionRoot) {
        feedInViewRef.current = false;
        el.pause();
        return;
      }
      el.preload = shouldLoadMedia ? (eagerLoad ? "auto" : "metadata") : "none";
      /** Fraction of the video element that must intersect the scroll root to allow playback */
      const visibilityThreshold = 0.8;
      const root = intersectionRoot;
      const updatePlaybackForVisibility = (inScrollView: boolean) => {
        if (inScrollView) {
          feedInViewRef.current = true;
          // Auto-unmute when landing on a post, unless user muted it manually (or carousel ref says muted).
          const stickyMuted = mutePreferenceRef?.current ?? userForcedMutedRef.current;
          if (!stickyMuted && el.muted) {
            applyMutedToElement(el, false);
            setAudioMuted(false);
          }
          if (!userPausedRef.current) tryPlay();
        } else {
          feedInViewRef.current = false;
          el.pause();
          userPausedRef.current = false;
        }
      };

      const observer = new IntersectionObserver(
        (entries) => {
          const v = entries[0];
          if (!v) return;
          const inScrollView = v.isIntersecting && v.intersectionRatio >= visibilityThreshold;
          updatePlaybackForVisibility(inScrollView);
        },
        {
          root,
          rootMargin: "0px",
          threshold: [0, 0.05, 0.25, 0.5, 0.65, 0.75, 0.8, 0.85, 0.95, 1],
        }
      );
      observer.observe(el);

      // Fallback guard: on fast scroll, force-pause if media left the root viewport.
      const checkVisibilityOnScroll = () => {
        const rr = root.getBoundingClientRect();
        const er = el.getBoundingClientRect();
        const overlap = Math.max(0, Math.min(er.bottom, rr.bottom) - Math.max(er.top, rr.top));
        const ratio = er.height > 0 ? overlap / er.height : 0;
        updatePlaybackForVisibility(ratio >= visibilityThreshold);
      };
      checkVisibilityOnScroll();
      root.addEventListener("scroll", checkVisibilityOnScroll, { passive: true });
      window.addEventListener("resize", checkVisibilityOnScroll);

      const bumpIfStillVisible = () => {
        if (feedInViewRef.current && !userPausedRef.current) tryPlay();
      };
      el.addEventListener("loadeddata", bumpIfStillVisible);
      el.addEventListener("canplay", bumpIfStillVisible);

      const onTabVisibility = () => {
        if (document.visibilityState !== "visible") {
          el.pause();
          return;
        }
        if (feedInViewRef.current && !userPausedRef.current) tryPlay();
      };
      document.addEventListener("visibilitychange", onTabVisibility);

      return () => {
        feedInViewRef.current = false;
        observer.disconnect();
        root.removeEventListener("scroll", checkVisibilityOnScroll);
        window.removeEventListener("resize", checkVisibilityOnScroll);
        el.removeEventListener("loadeddata", bumpIfStillVisible);
        el.removeEventListener("canplay", bumpIfStillVisible);
        document.removeEventListener("visibilitychange", onTabVisibility);
      };
    }

    el.preload = shouldLoadMedia ? "auto" : "none";

    const onLifecyclePlay = () => tryPlay();
    el.addEventListener("loadeddata", onLifecyclePlay);
    el.addEventListener("canplay", onLifecyclePlay);

    const onVis = () => {
      if (document.visibilityState === "visible") tryPlay();
    };
    document.addEventListener("visibilitychange", onVis);

    requestAnimationFrame(() => tryPlay());

    return () => {
      el.removeEventListener("loadeddata", onLifecyclePlay);
      el.removeEventListener("canplay", onLifecyclePlay);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [
    variant,
    playWhenVisible,
    intersectionRoot,
    tryPlay,
    safeSrc,
    safeHls,
    safeLow,
    shouldLoadMedia,
    eagerLoad,
    applyMutedToElement,
    mutePreferenceRef,
  ]);

  const handleVideoClick = (e: MouseEvent<HTMLVideoElement>) => {
    if (variant === "thumbnail") e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      userPausedRef.current = false;
      const p = el.play();
      if (p?.catch) {
        p.catch(() => {
          if (variant === "player" && !el.muted) {
            applyMutedToElement(el, true);
            setAudioMuted(true);
            void el.play().catch(() => {});
          }
        });
      }
    } else {
      userPausedRef.current = true;
      el.pause();
    }
  };

  const handleMuteButtonClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const el = videoRef.current;
    if (!el || variant !== "player") return;

    setAudioMuted((prev) => {
      const next = !prev;
      userForcedMutedRef.current = next;
      if (mutePreferenceRef) mutePreferenceRef.current = next;
      /**
       * Same user gesture: toggle muted + nudge play(). Browsers often keep audio off until
       * unmute happens inside a gesture and playback is (re)started (Safari/iOS + Chrome autoplay rules).
       */
      el.volume = 1;
      applyMutedToElement(el, next);
      if (!next) void el.play().catch(() => {});
      return next;
    });
  };

  return (
    <div
      className={cn(
        "relative isolate h-full w-full [contain:layout_style_paint]",
        variant === "thumbnail" && "pointer-events-none"
      )}
    >
      <video
        ref={videoRef}
        loop
        className={cn(
          "h-full w-full object-cover",
          variant === "player" && "cursor-pointer",
          className
        )}
        preload={
          !shouldLoadMedia
            ? "none"
            : variant === "thumbnail" || (variant === "player" && playWhenVisible && !eagerLoad)
              ? "metadata"
              : "auto"
        }
        poster={safePoster || undefined}
        disablePictureInPicture
        disableRemotePlayback
        autoPlay={!(variant === "player" && playWhenVisible)}
        playsInline
        title={variant === "player" ? "Tap to pause or play" : undefined}
        onClick={variant === "thumbnail" ? undefined : handleVideoClick}
        muted={variant === "thumbnail" ? true : audioMuted}
      />
      {variant === "player" && (
        <button
          type="button"
          onClick={handleMuteButtonClick}
          className="absolute bottom-2 right-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/65 text-white shadow-md backdrop-blur-sm transition-colors hover:bg-black/85 focus:outline-none focus:ring-2 focus:ring-white/40"
          aria-label={audioMuted ? "Unmute video" : "Mute video"}
        >
          {audioMuted ? <VolumeX className="h-4 w-4" aria-hidden /> : <Volume2 className="h-4 w-4" aria-hidden />}
        </button>
      )}
    </div>
  );
}

ArtistProfileVideoInner.displayName = "ArtistProfileVideo";

export const ArtistProfileVideo = memo(ArtistProfileVideoInner);
