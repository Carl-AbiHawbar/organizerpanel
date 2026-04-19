import { cn } from "@/lib/utils";
import { toWebpCandidateUrl } from "@/lib/toWebpUrl";

type ImgProps = React.ImgHTMLAttributes<HTMLImageElement>;

/** Default `decoding="async"`; lazy-load unless `priority` (LCP / above-the-fold). */
export function OptimizedImg({
  priority,
  className,
  loading,
  decoding,
  fetchPriority,
  ...rest
}: ImgProps & { priority?: boolean }) {
  return (
    <img
      {...rest}
      className={cn(className)}
      decoding={decoding ?? "async"}
      loading={priority ? "eager" : loading ?? "lazy"}
      fetchPriority={priority ? "high" : fetchPriority}
    />
  );
}

/**
 * Serves `.webp` when present (build script) with raster fallback. For remote `http(s)` URLs, renders `<img>` only.
 * `picture` uses `display: contents` so layout matches a lone `<img>` inside flex/link wrappers.
 */
export function RasterWebpPicture({
  src,
  className,
  ...imgProps
}: ImgProps & { src: string }) {
  const { className: imgClass, ...rest } = imgProps;
  const mergedClass = cn(className, imgClass);
  const webp = toWebpCandidateUrl(src);
  if (!webp) {
    return <OptimizedImg src={src} className={mergedClass} {...rest} />;
  }
  return (
    <picture className="contents">
      <source srcSet={webp} type="image/webp" />
      <OptimizedImg {...rest} src={src} className={mergedClass} />
    </picture>
  );
}
