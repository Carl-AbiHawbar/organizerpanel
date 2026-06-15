import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Sparkles, X, Send, Loader2, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { sendAssistantMessage, type AssistantMessage } from "@/services/organizerApi";

// Internal links the model is told to emit (e.g. /vendor/settings#settings-venues).
// One global regex to split, one anchored (non-global) to test each fragment.
const LINK_SPLIT = /(\/vendor\/[A-Za-z0-9/_#-]+)/g;
const LINK_TEST = /^\/vendor\/[A-Za-z0-9/_#-]+$/;

// Mobile launcher dock position. Per-session only (sessionStorage), so it resets
// to the default (right edge, beside the dashboard New-event button) on a fresh
// browser session. The tab always rests on the LEFT or RIGHT border, but its
// height along that border is freely chosen by dragging.
const DOCK_SIDE_KEY = "assistantDockSide";
const DOCK_TOP_KEY = "assistantDockTop";
const TAB_WIDTH = 36; // px — matches the w-9 launcher tab
const TAB_HEIGHT = 56; // px — matches the h-14 launcher tab
const MIN_TOP = 64; // keep it clear of the sticky header
const BOTTOM_GAP = 88; // keep it clear of the bottom tab bar
const DRAG_THRESHOLD = 6; // px of travel before a press becomes a drag (not a tap)

const clampTop = (v: number) => {
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  return Math.min(Math.max(v, MIN_TOP), Math.max(MIN_TOP, vh - TAB_HEIGHT - BOTTOM_GAP));
};

export default function AssistantWidget() {
  const { t, language } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── Mobile launcher dock + drag ────────────────────────────────────────
  // The slim launcher tab rests on the right (or left) border. By default, on
  // every page, it bottom-aligns with the page's action toolbar — i.e. just
  // above the hairline under the title, level with the last header buttons. The
  // user can grab and drag it anywhere; on release it snaps to the nearest side
  // border and keeps that height, persisted for the browser session.
  const [dockSide, setDockSide] = useState<"left" | "right">(() =>
    typeof window !== "undefined" && window.sessionStorage.getItem(DOCK_SIDE_KEY) === "left"
      ? "left"
      : "right"
  );
  // User-chosen height along the border (px from top). null until the user drags
  // it this session — then it sticks across pages until a new browser session.
  const [dockTop, setDockTop] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    const raw = window.sessionStorage.getItem(DOCK_TOP_KEY);
    const n = raw === null ? NaN : Number(raw);
    return Number.isFinite(n) ? clampTop(n) : null;
  });
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null); // live finger position while dragging
  const [anchorTop, setAnchorTop] = useState<number | null>(null); // per-page default, aligned to the header toolbar
  const dragRef = useRef<{ id: number; startX: number; startY: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);

  // Per-page DEFAULT vertical position: bottom-align the tab with this page's
  // action toolbar (data-assistant-anchor), falling back to the header band
  // (data-assistant-band) on pages without actions. Re-measured on each route;
  // only used until the user drags the tab to a spot of their own (dockTop).
  useEffect(() => {
    if (!isMobile || dockTop !== null) {
      setAnchorTop(null);
      return;
    }
    const measure = () => {
      const el =
        document.querySelector<HTMLElement>("[data-assistant-anchor]") ??
        document.querySelector<HTMLElement>("[data-assistant-band]");
      if (!el) return false;
      const r = el.getBoundingClientRect();
      if (r.height <= 0) return false;
      // Recover the toolbar's at-rest (scroll-top) position so the fixed tab
      // lands correctly even if the page mounted already scrolled (the <main>
      // scroll container isn't reset on every route change).
      const scroller = el.closest("main") ?? document.querySelector("main");
      const scrollTop = scroller ? scroller.scrollTop : 0;
      setAnchorTop(clampTop(Math.round(r.bottom + scrollTop - TAB_HEIGHT))); // tab bottom = toolbar bottom
      return true;
    };

    let cancelled = false;
    let ro: ResizeObserver | null = null;
    const observeBand = () => {
      if (ro || typeof ResizeObserver === "undefined") return;
      const band = document.querySelector<HTMLElement>("[data-assistant-band]");
      if (!band) return;
      // The header reflows as the title's web font swaps in on first (cold) load,
      // pushing the toolbar down — re-measure so the tab follows to its real spot.
      ro = new ResizeObserver(() => measure());
      ro.observe(band);
    };

    let tries = 0;
    let found = measure();
    if (found) observeBand();
    const id = window.setInterval(() => {
      tries += 1;
      if (!found) {
        found = measure();
        if (found) observeBand();
      }
      if (found || tries > 30) window.clearInterval(id);
    }, 80);

    // Fonts loading is the usual cold-load culprit behind a too-high first paint.
    const fontsReady = (document as Document).fonts?.ready;
    if (fontsReady) {
      void fontsReady.then(() => {
        if (!cancelled) measure();
      });
    }
    const onResize = () => measure();
    window.addEventListener("resize", onResize);

    return () => {
      cancelled = true;
      window.clearInterval(id);
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
  }, [isMobile, dockTop, location.pathname]);

  // Lock the page behind the full-width sheet on mobile so a fling can't scroll/bleed it.
  useBodyScrollLock(open && isMobile);

  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Keep the latest message in view as the thread grows / while "thinking".
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  // Focus the composer when the panel opens.
  useEffect(() => {
    if (open) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  // Escape closes the panel.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const goTo = (to: string) => {
    const hashIndex = to.indexOf("#");
    const hash = hashIndex >= 0 ? to.slice(hashIndex + 1) : "";
    navigate(to);
    if (isMobile) setOpen(false);
    if (hash) {
      window.setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 450);
    }
  };

  const ask = async (raw: string) => {
    const content = raw.trim();
    if (!content || loading) return;
    const next: AssistantMessage[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setError(null);
    setLoading(true);
    try {
      const res = await sendAssistantMessage({
        messages: next,
        page: { path: location.pathname, title: document.title },
        lang: language,
      });
      const text = res.demo ? t("assistant.demoUnavailable") : res.reply;
      setMessages((m) => [...m, { role: "assistant", content: text || t("assistant.errorNetwork") }]);
    } catch {
      setError(t("assistant.errorNetwork"));
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void ask(input);
  };

  // ── Launcher tab: drag anywhere, snap to the nearest side border ───────
  const onTabPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    suppressClickRef.current = false;
    dragRef.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, moved: false };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* capture is best-effort */
    }
  };

  const onTabPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD) return;
    d.moved = true;
    // Follow the finger on both axes; release snaps X to a side border, keeps Y.
    setDrag({
      x: Math.min(Math.max(e.clientX - TAB_WIDTH / 2, 0), window.innerWidth - TAB_WIDTH),
      y: clampTop(e.clientY - TAB_HEIGHT / 2),
    });
  };

  const onTabPointerEnd = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* capture is best-effort */
    }
    if (d.moved) {
      suppressClickRef.current = true; // a drag must not also open the panel
      const side = e.clientX < window.innerWidth / 2 ? "left" : "right";
      const top = clampTop(e.clientY - TAB_HEIGHT / 2);
      setDockSide(side);
      setDockTop(top);
      try {
        window.sessionStorage.setItem(DOCK_SIDE_KEY, side);
        window.sessionStorage.setItem(DOCK_TOP_KEY, String(top));
      } catch {
        /* private mode / storage disabled — just don't persist */
      }
    }
    setDrag(null);
  };

  const onTabClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    setOpen(true);
  };

  const suggestions = [
    t("assistant.sugCreateEvent"),
    t("assistant.sugEditVenue"),
    t("assistant.sugRefunds"),
    t("assistant.sugCheckin"),
  ];

  const renderContent = (text: string) =>
    text.split("\n").map((line, li) => (
      <span key={li} className="block" dir="auto">
        {line.split(LINK_SPLIT).map((part, pi) =>
          LINK_TEST.test(part) ? (
            <button
              key={pi}
              type="button"
              onClick={() => goTo(part)}
              className="mx-0.5 inline rounded-md bg-[#AA2C1F]/15 px-1.5 py-0.5 text-[#E5D4CC] underline decoration-[#AA2C1F]/50 underline-offset-2 transition-colors hover:bg-[#AA2C1F]/25 hover:text-[#F6F6D6]"
            >
              {part}
            </button>
          ) : (
            <span key={pi}>{part}</span>
          )
        )}
      </span>
    ));

  return (
    <>
      {/* ── Launchers ───────────────────────────────────────────────────── */}
      {/* Desktop: floating button, bottom-right. */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t("assistant.launcherAria")}
        aria-expanded={open}
        className={cn(
          "hidden md:flex fixed bottom-6 right-6 z-[58] h-14 w-14 items-center justify-center rounded-full",
          "bg-gradient-to-b from-[#F6F6D6] to-[#DCDCB0] text-[#13130D]",
          "shadow-[inset_0_1px_0_rgba(255,255,255,0.7),inset_0_-3px_8px_rgba(0,0,0,0.3),0_0_0_1px_rgba(170,44,31,0.5),0_0_22px_rgba(170,44,31,0.35),0_10px_28px_rgba(0,0,0,0.6)]",
          "transition-transform duration-200 hover:scale-105 active:translate-y-px"
        )}
      >
        {open ? <X className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
      </button>

      {/* Mobile: draggable "bump" tab. By default, on every page, it rests on the
          right border bottom-aligned with that page's header toolbar (just above
          the hairline under the title). Grab and drag it anywhere — on release it
          snaps to the nearest side border and keeps your height, sticking across
          pages for the rest of the browser session. */}
      {!open && (
        <button
          type="button"
          onPointerDown={onTabPointerDown}
          onPointerMove={onTabPointerMove}
          onPointerUp={onTabPointerEnd}
          onPointerCancel={onTabPointerEnd}
          onClick={onTabClick}
          aria-label={t("assistant.tabAria")}
          style={(() => {
            const s: CSSProperties = {};
            if (drag) {
              // Free-floating: follow the finger on both axes.
              s.left = drag.x;
              s.top = drag.y;
              s.right = "auto";
            } else {
              // Resting: dragged height if set, else this page's toolbar anchor.
              s.top = clampTop(dockTop ?? anchorTop ?? MIN_TOP);
            }
            return s;
          })()}
          className={cn(
            "md:hidden fixed z-[58] flex h-14 w-9 touch-none select-none items-center justify-center",
            "border border-[#E8E8C4]/15 bg-[#0B0B07]/95 text-[#F6F6D6] backdrop-blur",
            "shadow-[0_8px_22px_rgba(0,0,0,0.55),0_0_0_1px_rgba(170,44,31,0.35),0_0_16px_rgba(170,44,31,0.25)]",
            drag
              ? // While dragging: a free-floating pill following the finger.
                "scale-105 cursor-grabbing rounded-2xl"
              : cn(
                  "cursor-grab transition-transform duration-150 active:scale-95",
                  dockSide === "left"
                    ? "left-0 rounded-r-2xl border-l-0"
                    : "right-0 rounded-l-2xl border-r-0"
                )
          )}
        >
          <Sparkles className="h-5 w-5" />
        </button>
      )}

      {/* ── Panel ───────────────────────────────────────────────────────── */}
      {open && (
        <>
          {/* Mobile-only dimmer behind the sheet. */}
          <div
            className="md:hidden fixed inset-0 z-[65] bg-black/60 backdrop-blur-sm animate-in fade-in-0 duration-150"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div
            role="dialog"
            aria-modal="false"
            aria-label={t("assistant.title")}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "fixed z-[70] flex flex-col overflow-hidden border border-[#E8E8C4]/12 bg-[#0B0B07] shadow-2xl",
              "inset-x-0 bottom-0 h-[82vh] rounded-t-2xl animate-in slide-in-from-bottom-4 duration-200",
              "md:inset-auto md:bottom-24 md:right-6 md:h-[560px] md:w-[380px] md:max-h-[calc(100vh-7rem)] md:rounded-2xl md:slide-in-from-bottom-2"
            )}
          >
            {/* Header */}
            <div className="flex items-center gap-3 border-b border-[#E8E8C4]/10 px-4 py-3">
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#F6F6D6] to-[#DCDCB0] text-[#13130D] shadow-[0_0_0_1px_rgba(170,44,31,0.4),0_0_14px_rgba(170,44,31,0.3)]">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-tight text-[#F6F6D6]">{t("assistant.title")}</p>
                <p className="truncate text-xs text-[#9C9C78]">{t("assistant.subtitle")}</p>
              </div>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setError(null);
                  }}
                  aria-label={t("assistant.reset")}
                  title={t("assistant.reset")}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-[#9C9C78] transition-colors hover:bg-[#F6F6D6]/5 hover:text-[#F6F6D6]"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("assistant.close")}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#9C9C78] transition-colors hover:bg-[#F6F6D6]/5 hover:text-[#F6F6D6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4">
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="rounded-2xl rounded-tl-sm border border-[#E8E8C4]/10 bg-[#F6F6D6]/[0.04] p-3.5">
                    <p className="text-sm font-medium text-[#F6F6D6]">{t("assistant.greeting")}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#C9C9A4]">{t("assistant.greetingHint")}</p>
                  </div>
                  <div>
                    <p className="mb-2 px-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9C9C78]">
                      {t("assistant.suggestionsTitle")}
                    </p>
                    <div className="flex flex-col gap-2">
                      {suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => void ask(s)}
                          dir="auto"
                          className="rounded-xl border border-[#E8E8C4]/10 bg-black/30 px-3 py-2.5 text-left text-sm text-[#C9C9A4] transition-colors hover:border-[#AA2C1F]/30 hover:bg-[#F6F6D6]/[0.04] hover:text-[#F6F6D6]"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((m, i) => (
                  <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                    <div
                      className={cn(
                        "max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                        m.role === "user"
                          ? "rounded-br-sm bg-gradient-to-b from-[#F6F6D6] to-[#DCDCB0] text-[#13130D]"
                          : "rounded-bl-sm border border-[#E8E8C4]/10 bg-[#F6F6D6]/[0.04] text-[#E8E8C4]"
                      )}
                    >
                      {m.role === "assistant" ? renderContent(m.content) : <span dir="auto">{m.content}</span>}
                    </div>
                  </div>
                ))
              )}

              {loading && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-[#E8E8C4]/10 bg-[#F6F6D6]/[0.04] px-3.5 py-2.5 text-sm text-[#9C9C78]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("assistant.thinking")}
                  </div>
                </div>
              )}

              {error && (
                <p className="rounded-xl border border-[#AA2C1F]/30 bg-[#3A0D0A]/40 px-3 py-2 text-xs text-[#E5D4CC]">
                  {error}
                </p>
              )}

              <div ref={endRef} />
            </div>

            {/* Composer */}
            <form onSubmit={onSubmit} className="border-t border-[#E8E8C4]/10 p-3">
              <div className="flex items-end gap-2">
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t("assistant.placeholder")}
                  maxLength={2000}
                  dir="auto"
                  className="h-11 flex-1 rounded-xl border border-[#E8E8C4]/12 bg-black/25 px-3.5 text-sm text-[#F6F6D6] placeholder:text-[#6E6E54] focus:border-[#DCDCB0]/50 focus:outline-none focus:ring-0"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  aria-label={t("assistant.send")}
                  className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#F6F6D6] to-[#DCDCB0] text-[#13130D] shadow-[inset_0_-2px_6px_rgba(0,0,0,0.2),0_0_0_1px_rgba(170,44,31,0.4)] transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1.5 px-1 text-center text-[10px] text-[#6E6E54]">{t("assistant.disclaimer")}</p>
            </form>
          </div>
        </>
      )}
    </>
  );
}
