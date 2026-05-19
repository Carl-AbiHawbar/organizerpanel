import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Video } from "lucide-react";
import type { CarouselApi } from "@/components/ui/carousel";
import { PostMediaPinchZoom } from "@/components/PostMediaPinchZoom";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { ArtistProfileVideo } from "@/components/ArtistProfileVideo";
import { RasterWebpPicture } from "@/components/OptimizedImg";
import { cn, encodeMediaPath } from "@/lib/utils";

function isVideoSlideUrl(url: string): boolean {
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(url.trim());
}

export interface ArtistPostCarouselProps {
  urls: string[];
  alt: string;
  /** Mobile / grid: cover; desktop dialog: contain */
  objectFit?: "cover" | "contain";
  className?: string;
  /** Mobile feed: scroll root so video slides use the same visibility rules as single-video posts */
  videoIntersectionRoot?: HTMLElement | null;
  /** Parallel to `urls`: for video slides, optional progressive `srcLow` + `poster` (matches `ArtistPost.carouselSlideMeta`). */
  videoSlideMeta?: Array<{ srcLow?: string; poster?: string } | undefined>;
}

/**
 * Instagram-style multi-image post: swipe / drag between slides, dot indicators.
 * Wrapped with `dir="ltr"` so swipe direction stays consistent in RTL profiles.
 * Slide backdrop uses panel grey (#232323) so letterboxing matches the profile UI, not pure black.
 */
export function ArtistPostCarousel({
  urls,
  alt,
  objectFit = "cover",
  className,
  videoIntersectionRoot,
  videoSlideMeta,
}: ArtistPostCarouselProps) {
  const [api, setApi] = useState<CarouselApi | null>(null);
  const [current, setCurrent] = useState(0);
  /** While true, Embla must not capture horizontal drags (pinch-zoom active) */
  const pinchLocksCarouselRef = useRef(false);
  /** User mute toggle persists across video slides in this carousel */
  const carouselMutePreferenceRef = useRef(false);

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setCurrent(api.selectedScrollSnap());
    onSelect();
    api.on("select", onSelect);
    api.on("reInit", onSelect);
    return () => {
      api.off("select", onSelect);
      api.off("reInit", onSelect);
    };
  }, [api]);

  const watchDrag = useCallback(
    () => !pinchLocksCarouselRef.current,
    []
  );

  const emblaOpts = useMemo(
    () => ({
      align: "start" as const,
      loop: false,
      dragFree: false,
      watchDrag,
    }),
    [watchDrag]
  );

  if (urls.length === 0) return null;

  return (
    <div
      dir="ltr"
      className={cn("relative h-full min-h-0 w-full touch-pan-y", className)}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Carousel setApi={setApi} className="h-full w-full" opts={emblaOpts}>
        <CarouselContent className="h-full">
          {urls.map((url, i) => {
            const safeUrl = encodeMediaPath(url.trim());
            const meta = videoSlideMeta?.[i];
            return (
            <CarouselItem key={`${url}-${i}`} className="h-full min-h-0 basis-full pl-0">
              <PostMediaPinchZoom
                resetSignal={current}
                onZoomedChange={(z) => {
                  pinchLocksCarouselRef.current = z;
                }}
                className="h-full"
              >
                <div className="relative h-full w-full min-h-[120px] bg-[#232323]">
                  {isVideoSlideUrl(url) ? (
                    i === current ? (
                      <ArtistProfileVideo
                        key={`${url}-${videoSlideMeta?.[i]?.srcLow ?? ""}`}
                        src={url.trim()}
                        srcLow={meta?.srcLow}
                        poster={meta?.poster}
                        variant="player"
                        playWhenVisible={!!videoIntersectionRoot}
                        intersectionRoot={videoIntersectionRoot ?? null}
                        mutePreferenceRef={carouselMutePreferenceRef}
                        className={objectFit === "contain" ? "object-contain" : "object-cover"}
                      />
                    ) : (
                      <div
                        className="flex h-full min-h-[120px] w-full items-center justify-center bg-[#232323]"
                        aria-hidden
                      >
                        <Video className="h-10 w-10 text-white/25" />
                      </div>
                    )
                  ) : (
                    <RasterWebpPicture
                      src={safeUrl}
                      alt={`${alt} — ${i + 1} of ${urls.length}`}
                      className={cn(
                        "absolute inset-0 h-full w-full select-none",
                        objectFit === "contain" ? "object-contain" : "object-cover"
                      )}
                      draggable={false}
                      loading={i === 0 ? "eager" : "lazy"}
                      decoding="async"
                    />
                  )}
                </div>
              </PostMediaPinchZoom>
            </CarouselItem>
          );
          })}
        </CarouselContent>
        {urls.length > 1 && (
          <>
            <CarouselPrevious
              type="button"
              className={cn(
                "z-20 hidden h-10 w-10 border-white/25 bg-black/55 text-white shadow-md backdrop-blur-sm hover:bg-black/75 hover:text-white disabled:pointer-events-none disabled:opacity-25 md:flex",
                "left-2 top-1/2 -translate-y-1/2"
              )}
            />
            <CarouselNext
              type="button"
              className={cn(
                "z-20 hidden h-10 w-10 border-white/25 bg-black/55 text-white shadow-md backdrop-blur-sm hover:bg-black/75 hover:text-white disabled:pointer-events-none disabled:opacity-25 md:flex",
                "right-2 top-1/2 -translate-y-1/2"
              )}
            />
          </>
        )}
      </Carousel>
      {urls.length > 1 && (
        <div
          className="pointer-events-none absolute bottom-3 left-0 right-0 flex justify-center gap-1"
          aria-hidden
        >
          {urls.map((_, i) => (
            <span
              key={i}
              className={cn(
                "h-1.5 w-1.5 rounded-full transition-colors",
                i === current ? "bg-white" : "bg-white/35"
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
