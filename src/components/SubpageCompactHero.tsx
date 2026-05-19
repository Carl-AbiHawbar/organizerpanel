import { RasterWebpPicture } from "@/components/OptimizedImg";
import { heroBannerSrc, type HeroBannerId } from "@/components/BrandSubpageShell";
import { cn } from "@/lib/utils";

/** Slim cinematic band aligned with BrandSubpageShell hero treatment (legal / policy pages). */
export function SubpageCompactHero({
  bannerId,
  alt,
  src,
  lighterOverlay = false,
  borderClassName,
}: {
  bannerId: HeroBannerId;
  alt: string;
  src?: string;
  lighterOverlay?: boolean;
  borderClassName?: string;
}) {
  return (
    <div
      className={cn(
        "relative mb-8 h-44 w-full overflow-hidden rounded-2xl ring-1 ring-white/12 md:h-52",
        borderClassName,
      )}
    >
      <RasterWebpPicture
        src={src ?? heroBannerSrc(bannerId)}
        alt={alt}
        className="h-full w-full object-cover"
        loading="lazy"
      />
      <div
        className={
          lighterOverlay
            ? "absolute inset-0 bg-gradient-to-t from-black/70 via-black/35 to-black/15"
            : "absolute inset-0 bg-gradient-to-t from-black via-black/55 to-black/25"
        }
        aria-hidden
      />
      <div
        className={
          lighterOverlay
            ? "absolute inset-0 bg-gradient-to-r from-black/25 via-transparent to-black/25"
            : "absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-black/40"
        }
        aria-hidden
      />
    </div>
  );
}
