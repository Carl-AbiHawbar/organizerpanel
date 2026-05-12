import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Mobile-only pill button: tap → smooth-scroll to ticket selection.
 * Rotating `--book-angle` + conic-gradient sweep — same animation tech as the
 * homepage hero "Book now" — masked to the 2px outer border ring AND to the
 * stroke of a stretched ticket icon, so both glows play in sync.
 */
interface MobileTicketScrollButtonProps {
  onClick: () => void;
  className?: string;
}

const ACCENT_GLOW = "hsla(45, 95%, 72%, 0.95)";

/** lucide `Ticket` paths, stroked black for use as a CSS mask. */
const TICKET_STROKE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/>' +
  '<path d="M13 5v2"/>' +
  '<path d="M13 17v2"/>' +
  '<path d="M13 11v2"/>' +
  "</svg>";
const TICKET_MASK_URL = `url("data:image/svg+xml;utf8,${encodeURIComponent(TICKET_STROKE_SVG)}")`;

export function MobileTicketScrollButton({ onClick, className }: MobileTicketScrollButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const angleRef = useRef(0);
  const rafRef = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.setProperty("--book-angle", "40deg");
      return;
    }
    const tick = () => {
      angleRef.current = (angleRef.current + 1) % 360;
      el.style.setProperty("--book-angle", `${angleRef.current}deg`);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-label="Scroll to tickets"
      className={cn(
        "relative pointer-events-auto inline-flex h-11 w-14 items-center justify-center rounded-full bg-transparent",
        "shadow-[0_4px_18px_-2px_rgba(255,215,80,0.22)]",
        "transition-[transform,filter] duration-200",
        "hover:brightness-105 active:scale-95",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/40",
        className
      )}
    >
      {/* Outer rotating gold sweep — masked to the 2px ring */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          padding: "2px",
          background: `conic-gradient(from var(--book-angle, 0deg), transparent, ${ACCENT_GLOW} 10%, transparent 20%)`,
          backgroundClip: "border-box",
          WebkitBackgroundClip: "border-box",
          backgroundOrigin: "border-box",
          WebkitMask:
            "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0) border-box",
          WebkitMaskComposite: "xor",
          mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0) border-box",
          maskComposite: "exclude",
        }}
      />
      {/* Inner stretched ticket — light grey outline always visible, neon gold sweep moves through it */}
      <span
        aria-hidden
        className="relative inline-block"
        style={{
          width: 48,
          height: 22,
          background:
            "conic-gradient(from var(--book-angle, 0deg)," +
            "rgba(200,200,200,0.62) 0%," +
            "hsl(50, 100%, 58%) 9%," +
            "hsl(54, 100%, 70%) 12%," +
            "hsl(50, 100%, 58%) 15%," +
            "rgba(200,200,200,0.62) 22%," +
            "rgba(200,200,200,0.62) 100%)",
          WebkitMaskImage: TICKET_MASK_URL,
          WebkitMaskRepeat: "no-repeat",
          WebkitMaskPosition: "center",
          WebkitMaskSize: "100% 100%",
          maskImage: TICKET_MASK_URL,
          maskRepeat: "no-repeat",
          maskPosition: "center",
          maskSize: "100% 100%",
          filter:
            "drop-shadow(0 0 3px rgba(255,224,90,0.55)) drop-shadow(0 1px 2px rgba(0,0,0,0.22))",
        }}
      />
    </button>
  );
}
