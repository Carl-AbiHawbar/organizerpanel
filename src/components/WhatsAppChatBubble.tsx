import { useCallback, useLayoutEffect, useState } from "react";
import { getWhatsAppChatUrl } from "@/config/whatsapp";

const FOOTER_ID = "site-footer";
/** Max bubble size from clamp(…5.5rem) — used to detect footer overlap. */
const BUBBLE_MAX_HEIGHT_PX = 88;
const FOOTER_HIDE_CLEARANCE_PX = 16;

const WHATSAPP_ICON_FILTER =
  "drop-shadow(0 0 0.5px rgb(0 0 0 / 0.55)) drop-shadow(0 0 1px rgb(255 255 255 / 0.9)) drop-shadow(0 2px 10px rgb(0 0 0 / 0.35))";
const BASE_BOTTOM_PX = 22;

const WIDGET_SIZE_CLASS =
  "size-[clamp(3.25rem,2vw+2.75rem,5.5rem)]";

const MOBILE_LAYOUT_MAX_PX = 1023;
const MOBILE_SCROLL_REVEAL_PX = 28;

let safeAreaBottomCachePx = 0;

function isMobileLayoutViewport(): boolean {
  if (typeof window === "undefined") return false;
  return window.innerWidth <= MOBILE_LAYOUT_MAX_PX;
}

function shouldRevealWidgetForScroll(): boolean {
  if (typeof window === "undefined") return true;
  if (!isMobileLayoutViewport()) return true;
  return window.scrollY > MOBILE_SCROLL_REVEAL_PX;
}

function refreshSafeAreaBottomPx(): void {
  if (typeof document === "undefined") return;
  const probe = document.createElement("div");
  probe.style.cssText =
    "position:fixed;left:-9999px;bottom:0;padding-bottom:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none;";
  document.body.appendChild(probe);
  safeAreaBottomCachePx = parseFloat(getComputedStyle(probe).paddingBottom) || 0;
  document.body.removeChild(probe);
}

function computeBottomPx(): number {
  return Math.max(BASE_BOTTOM_PX, safeAreaBottomCachePx);
}

/** True when the footer has scrolled up into the bottom-right bubble area — hide instead of lifting. */
function isFooterCoveringBubbleZone(): boolean {
  const footer = document.getElementById(FOOTER_ID);
  if (!footer) return false;
  const footTop = footer.getBoundingClientRect().top;
  const vh = window.visualViewport?.height ?? window.innerHeight;
  const reserve =
    BUBBLE_MAX_HEIGHT_PX + BASE_BOTTOM_PX + FOOTER_HIDE_CLEARANCE_PX;
  return footTop < vh - reserve;
}

export function WhatsAppChatBubble() {
  const href = getWhatsAppChatUrl();
  const [bottomPx, setBottomPx] = useState(BASE_BOTTOM_PX);
  const [revealed, setRevealed] = useState(() => shouldRevealWidgetForScroll());
  const [hiddenByFooter, setHiddenByFooter] = useState(false);

  const updatePosition = useCallback(() => {
    setBottomPx(computeBottomPx());
    setHiddenByFooter(isFooterCoveringBubbleZone());
  }, []);

  const syncReveal = useCallback(() => {
    setRevealed(shouldRevealWidgetForScroll());
  }, []);

  useLayoutEffect(() => {
    if (!href) return;

    refreshSafeAreaBottomPx();
    updatePosition();
    syncReveal();

    const onScroll = () => {
      updatePosition();
      syncReveal();
    };

    const onResizeOrSafeChange = () => {
      refreshSafeAreaBottomPx();
      updatePosition();
      syncReveal();
    };

    const opts: AddEventListenerOptions = { passive: true };
    window.addEventListener("scroll", onScroll, opts);
    window.addEventListener("resize", onResizeOrSafeChange);
    const vv = window.visualViewport;
    vv?.addEventListener("resize", onResizeOrSafeChange);
    vv?.addEventListener("scroll", onScroll);

    const footer = document.getElementById(FOOTER_ID);
    const ro =
      footer && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => updatePosition())
        : null;
    ro?.observe(footer);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResizeOrSafeChange);
      vv?.removeEventListener("resize", onResizeOrSafeChange);
      vv?.removeEventListener("scroll", onScroll);
      ro?.disconnect();
    };
  }, [href, updatePosition, syncReveal]);

  if (!href) return null;

  const visible = revealed && !hiddenByFooter;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{ bottom: bottomPx }}
      aria-hidden={!visible}
      tabIndex={visible ? undefined : -1}
      className={`fixed z-[250] flex ${WIDGET_SIZE_CLASS} items-center justify-center transition-[opacity,transform] duration-200 ease-out hover:scale-105 focus-visible:outline focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-100 right-[max(1.125rem,env(safe-area-inset-right,0px))] ${
        visible ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
      }`}
      aria-label="Chat on WhatsApp"
    >
      <span className="pointer-events-none flex size-full min-h-0 min-w-0 items-center justify-center">
        <picture className="block size-full min-h-0 min-w-0">
          <source srcSet="/media/images/whatsappIconNoBG.webp" type="image/webp" />
          <img
            src="/media/images/whatsappIconNoBG.png"
            alt=""
            width={88}
            height={88}
            draggable={false}
            decoding="async"
            style={{ filter: WHATSAPP_ICON_FILTER }}
            className="size-full select-none object-contain pointer-events-none"
            aria-hidden
          />
        </picture>
      </span>
    </a>
  );
}
