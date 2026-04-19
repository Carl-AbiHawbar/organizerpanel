import { RasterWebpPicture } from "@/components/OptimizedImg";
import { heroBannerSrc, type HeroBannerId } from "@/components/BrandSubpageShell";

/** Slim cinematic band aligned with BrandSubpageShell hero treatment (legal / policy pages). */
export function SubpageCompactHero({ bannerId, alt }: { bannerId: HeroBannerId; alt: string }) {
  return (
    <div className="relative mb-8 h-44 w-full overflow-hidden rounded-2xl ring-1 ring-white/12 md:h-52">
      <RasterWebpPicture
        src={heroBannerSrc(bannerId)}
        alt={alt}
        className="h-full w-full object-cover"
        loading="lazy"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/55 to-black/25" aria-hidden />
      <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-black/40" aria-hidden />
    </div>
  );
}
