import { forwardRef } from "react";
import { Link as RRLink, type LinkProps } from "react-router-dom";
import { preloadRouteChunkForTo } from "@/lib/routePreloads";

/**
 * Same as react-router `Link`, plus route chunk preload on hover / focus / touch
 * so lazy-loaded pages swap in without a visible Suspense gap.
 */
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { to, onPointerEnter, onMouseEnter, onFocus, onTouchStart, ...rest },
  ref
) {
  const warm = () => preloadRouteChunkForTo(to);

  return (
    <RRLink
      ref={ref}
      to={to}
      onPointerEnter={(e) => {
        warm();
        onPointerEnter?.(e);
      }}
      onMouseEnter={(e) => {
        warm();
        onMouseEnter?.(e);
      }}
      onFocus={(e) => {
        warm();
        onFocus?.(e);
      }}
      onTouchStart={(e) => {
        warm();
        onTouchStart?.(e);
      }}
      {...rest}
    />
  );
});

Link.displayName = "Link";
