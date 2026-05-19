import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@/components/RouterLink";
import { useLanguage } from "@/contexts/LanguageContext";

// ── brand tokens ──────────────────────────────────────────────────────────────
const RED = "#AA2C1F";
const BRIGHT = "#E04A2F";
const DEEP = "#3A0D0A";
const SOFT = "#E5D4CC";
const DISPLAY = "'Bricolage Grotesque', 'Inter', serif";
const BODY = "'Inter', sans-serif";

const HERO_TICKET_SRC = "/im-org/first-scene-ticket-finalV1.png";
const FIRST_SCENE_BG_SRC = "/im-org/first%20-scene-finalV1.png";
const FIRST_SCENE_LOWER_BG_SRC = "/im-org/iamo-scene2.png";
const SCENE2_PEOPLE_SRC = "/im-org/scene2-people.png";
const THIRD_FOUR_SCENE_BG_SRC = "/im-org/third-four-scene.png";
const PRE_LAST_SCENE_BG_SRC = "/im-org/pre-last-scene.png";
const LAST_SCENE_BG_SRC = "/im-org/last-scene.webp";

if (typeof document !== "undefined") {
  for (const [href, key, priority] of [
    [HERO_TICKET_SRC, "iamorganizer", "high"],
    [FIRST_SCENE_BG_SRC, "iamorganizer-first", "high"],
    [FIRST_SCENE_LOWER_BG_SRC, "iamorganizer-first-lower", "low"],
    [THIRD_FOUR_SCENE_BG_SRC, "iamorganizer-third-four", "low"],
    [PRE_LAST_SCENE_BG_SRC, "iamorganizer-pre-last", "low"],
    [LAST_SCENE_BG_SRC, "iamorganizer-last", "low"],
  ] as const) {
    if (!document.querySelector(`link[data-hero-preload="${key}"]`)) {
      const link = document.createElement("link");
      link.rel = "preload"; link.as = "image"; link.href = href;
      link.setAttribute("fetchpriority", priority);
      link.setAttribute("data-hero-preload", key);
      document.head.appendChild(link);
    }
  }
}

// ── cursor tilt hook: ticket front face looks at the cursor ──────────────────
function useCursorTilt(maxX = 35, maxY = 28) {
  const smoothed = useRef({ x: 0, y: 0 });
  const target   = useRef({ x: 0, y: 0 });
  const raf      = useRef(0);
  const [val, setVal] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      // Angle relative to the ticket's own centre (right column, vertically centred).
      const ticketCX = window.innerWidth  * 0.73;
      const ticketCY = window.innerHeight * 0.50;
      target.current.x =  ((e.clientX - ticketCX) / window.innerWidth)  * maxX;
      target.current.y =  ((e.clientY - ticketCY) / window.innerHeight) * maxY;
    };
    window.addEventListener("mousemove", onMove, { passive: true });

    const loop = () => {
      const LERP = 0.12;
      smoothed.current.x += (target.current.x - smoothed.current.x) * LERP;
      smoothed.current.y += (target.current.y - smoothed.current.y) * LERP;
      setVal({ x: smoothed.current.x, y: smoothed.current.y });
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf.current);
    };
  }, [maxX, maxY]);

  return val;
}

// ── cursor tilt scoped to an element's own centre (same mechanism as the hero ticket,
//    but the pivot is read from getBoundingClientRect() instead of hard-coded coordinates). ──
function useCursorTiltOnElement<T extends HTMLElement>(maxX = 20, maxY = 16) {
  const targetRef = useRef<T | null>(null);
  const smoothed = useRef({ x: 0, y: 0 });
  const targetCoords = useRef({ x: 0, y: 0 });
  const raf = useRef(0);
  const [val, setVal] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const el = targetRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      // Skip when the element is fully outside the viewport — otherwise the
      // global mousemove listener keeps feeding huge cursor-vs-center deltas
      // into the tilt while the element is scrolled off-screen.
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      targetCoords.current.x = ((e.clientX - cx) / window.innerWidth) * maxX;
      targetCoords.current.y = ((e.clientY - cy) / window.innerHeight) * maxY;
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    const loop = () => {
      const LERP = 0.12;
      smoothed.current.x += (targetCoords.current.x - smoothed.current.x) * LERP;
      smoothed.current.y += (targetCoords.current.y - smoothed.current.y) * LERP;
      setVal({ x: smoothed.current.x, y: smoothed.current.y });
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf.current);
    };
  }, [maxX, maxY]);
  return { ref: targetRef, tilt: val };
}

// ── Fidget-tilt for the hero ticket ───────────────────────────────────
// Grab anywhere on the ticket; a small extra tilt follows your drag with rubber-band
// resistance. Release → spring back to 0 so the natural cursor-tilt takes over.
//
// Direction follows physical "lift/push that corner" semantics:
//   - drag outward (away from center along the grab direction) → that corner/edge LIFTS
//   - drag inward  (toward center)                               → that corner/edge SINKS
//
// Leverage is axis-specific so edge grabs feel right:
//   - rotateY (horizontal tilt) scales by how far horizontally from center you grabbed
//   - rotateX (vertical tilt)   scales by how far vertically from center you grabbed
//   So grabbing the TOP edge: vertical drag tilts strongly, horizontal barely registers.
function useDraggableTicket(
  { sensitivity = 0.05, maxTilt = 10, stiffness = 0.18 }: { sensitivity?: number; maxTilt?: number; stiffness?: number } = {}
) {
  const rot = useRef({ x: 0, y: 0 });       // current rendered offset (deg)
  const target = useRef({ x: 0, y: 0 });    // where rot is springing toward
  const [, forceRender] = useState(0);
  const [grabbing, setGrabbing] = useState(false);
  // Latest grab position in normalized [-1, +1] coords; the consumer turns this
  // into a transform-origin at the opposing corner so the grabbed corner is the
  // one that swings during the tilt.
  const [grabPos, setGrabPos] = useState({ x: 0, y: 0 });
  const params = useRef({ sensitivity, maxTilt, stiffness });
  params.current = { sensitivity, maxTilt, stiffness };
  const st = useRef({ dragging: false, startX: 0, startY: 0, grabX: 0, grabY: 0 });
  const raf = useRef(0);
  const render = () => forceRender((t) => (t + 1) % 1e9);

  const tick = () => {
    const dx = target.current.x - rot.current.x;
    const dy = target.current.y - rot.current.y;
    // settled (and not actively dragging) → stop loop
    if (!st.current.dragging && Math.abs(dx) < 0.02 && Math.abs(dy) < 0.02) {
      rot.current.x = target.current.x;
      rot.current.y = target.current.y;
      render();
      return;
    }
    rot.current.x += dx * params.current.stiffness;
    rot.current.y += dy * params.current.stiffness;
    render();
    raf.current = requestAnimationFrame(tick);
  };

  const startTick = () => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(tick);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    e.preventDefault();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    // normalized grab position on the ticket (±1 at corners, 0 at center)
    st.current.grabX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    st.current.grabY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    setGrabPos({ x: st.current.grabX, y: st.current.grabY });
    st.current.dragging = true;
    st.current.startX = e.clientX;
    st.current.startY = e.clientY;
    setGrabbing(true);
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch (_) {}
    startTick();
  };

  useEffect(() => {
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const onMove = (e: PointerEvent) => {
      if (!st.current.dragging) return;
      const dx = e.clientX - st.current.startX;
      const dy = e.clientY - st.current.startY;
      const m = params.current.maxTilt;
      // Axis-specific leverage:
      //   Y-axis (left/right tilt) responds to how far HORIZONTALLY from center you grabbed.
      //   X-axis (up/down tilt)    responds to how far VERTICALLY   from center you grabbed.
      // Floor at 0.2 so center grabs still register a small tilt.
      const lvX = Math.max(0.2, Math.abs(st.current.grabX));
      const lvY = Math.max(0.2, Math.abs(st.current.grabY));
      // Physical "lift / push" mapping:
      //   drag right → right side forward (rotateY negative)
      //   drag down  → bottom forward      (rotateX positive)
      target.current.y = clamp(-dx * params.current.sensitivity * lvX, -m, m);
      target.current.x = clamp( dy * params.current.sensitivity * lvY, -m, m);
    };
    const onUp = () => {
      if (!st.current.dragging) return;
      st.current.dragging = false;
      target.current.x = 0;
      target.current.y = 0;
      setGrabbing(false);
      startTick();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      cancelAnimationFrame(raf.current);
    };
  }, []);

  return { rot: rot.current, grabbing, onPointerDown, grabPos };
}

// ── in-view + scroll-direction hook ──
// Toggles `inView` whenever the element enters/leaves the viewport (so the reveal can replay
// on scroll-up). Snapshots the scroll direction at the moment of each transition so the
// stagger order can be reversed when the user is scrolling back up.
function useInView<T extends Element>(threshold = 0.18) {
  const ref = useRef<T | null>(null);
  const dirRef = useRef<"down" | "up">("down");
  const lastYRef = useRef(typeof window !== "undefined" ? window.scrollY : 0);
  const [state, setState] = useState<{ inView: boolean; direction: "down" | "up" }>({ inView: false, direction: "down" });

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastYRef.current;
      if (Math.abs(delta) > 2) {
        dirRef.current = delta > 0 ? "down" : "up";
        lastYRef.current = y;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    const el = ref.current;
    let obs: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      obs = new IntersectionObserver(([entry]) => {
        setState({ inView: entry.isIntersecting, direction: dirRef.current });
      }, { threshold, rootMargin: "0px 0px -10% 0px" });
      obs.observe(el);
    } else if (el) {
      setState({ inView: true, direction: "down" });
    }

    return () => {
      window.removeEventListener("scroll", onScroll);
      obs?.disconnect();
    };
  }, [threshold]);

  return { ref, inView: state.inView, direction: state.direction };
}

// ── scroll-progress hook: 0→1 as the element passes through the viewport ─────
// Used by the analytics charts so the line draws / the pie fills in step with
// the user's scroll rather than just on enter/exit.
function useScrollProgress<T extends Element>() {
  const ref = useRef<T | null>(null);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 just before the element enters, 1 once it has fully scrolled past.
      const total = rect.height + vh;
      const passed = vh - rect.top;
      setProgress(Math.max(0, Math.min(1, passed / total)));
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return { ref, progress };
}

// ── simple scroll hook (no preventDefault, native scroll) ─────────────────────
function useScrollY() {
  const [y, setY] = useState(0);
  useEffect(() => {
    let raf = 0;
    const h = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setY(window.scrollY));
    };
    window.addEventListener("scroll", h, { passive: true });
    return () => { window.removeEventListener("scroll", h); cancelAnimationFrame(raf); };
  }, []);
  return y;
}

// ── viewport-width hook: returns true when the window is below `breakpoint` px ─
// Used by the default export to swap between desktop and mobile layouts so each
// layout can keep its own hook order without violating React's rules-of-hooks.
function useIsMobile(breakpoint = 900) {
  const get = () => typeof window !== "undefined" && window.matchMedia(`(max-width: ${breakpoint - 1}px)`).matches;
  const [isMobile, setIsMobile] = useState<boolean>(get);
  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setIsMobile(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, [breakpoint]);
  return isMobile;
}

// ── phone screens ─────────────────────────────────────────────────────────────
function StatusBar() {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "40px 16px 6px", fontSize: 9, color: SOFT, fontWeight: 600, letterSpacing: "0.05em", flexShrink: 0 }}>
      <span>9:41</span><span>●●● 100%</span>
    </div>
  );
}

function TabBar({ active = 0 }: { active?: number }) {
  return (
    <div style={{ marginTop: "auto", padding: "8px 0 18px", display: "flex", justifyContent: "space-around", background: "rgba(0,0,0,0.5)", borderTop: "1px solid rgba(229,212,204,0.08)", flexShrink: 0 }}>
      {[
        <path key="h" d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="currentColor" />,
        <><circle key="sc" cx="11" cy="11" r="8" /><path key="sl" d="m21 21-4.35-4.35" /></>,
        <path key="t" d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v2z" />,
        <><path key="up" d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle key="uc" cx="12" cy="7" r="4" /></>,
      ].map((icon, i) => (
        <svg key={i} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={i === active ? SOFT : "rgba(229,212,204,0.35)"} strokeWidth="2">{icon}</svg>
      ))}
    </div>
  );
}

function FeedScreen() {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: `linear-gradient(180deg, ${BRIGHT} 0%, ${RED} 30%, ${DEEP} 65%, #0a0202 100%)` }}>
      <StatusBar />
      <div style={{ padding: "0 14px 10px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ color: SOFT, fontSize: 11, fontWeight: 700 }}>LEBANON ▾</span>
        <div style={{ width: 26, height: 26, borderRadius: "50%", background: "rgba(0,0,0,0.3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={SOFT} strokeWidth="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>
        </div>
      </div>
      <div style={{ margin: "0 10px 10px", height: 110, borderRadius: 10, overflow: "hidden", background: "linear-gradient(135deg,#5a3a30,#2a1a14)", position: "relative", flexShrink: 0 }}>
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at center,rgba(224,74,47,0.6),rgba(58,13,10,0.9))" }} />
        <div style={{ position: "absolute", bottom: 8, left: 10, color: SOFT }}>
          <div style={{ fontSize: 6, opacity: 0.7, letterSpacing: 2, marginBottom: 1 }}>SUMMER OPENING</div>
          <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 16, letterSpacing: 1 }}>STAVROZ</div>
        </div>
      </div>
      <div style={{ padding: "0 10px", color: SOFT, flex: 1 }}>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 12, marginBottom: 3 }}>STAVROZ × ODIN</div>
        <div style={{ fontSize: 9, opacity: 0.6, marginBottom: 7 }}>Odin Mzaar · Sat, 10 Jun</div>
        <div style={{ display: "flex", gap: 4 }}>
          {["Deep House", "House"].map(t => (
            <span key={t} style={{ fontSize: 7, padding: "2px 6px", borderRadius: 999, background: "rgba(229,212,204,0.1)", border: "1px solid rgba(229,212,204,0.18)" }}>{t}</span>
          ))}
        </div>
      </div>
      <TabBar active={0} />
    </div>
  );
}

function EventDetailScreen() {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#0a0606" }}>
      <StatusBar />
      <div style={{ height: 185, background: `linear-gradient(180deg,${BRIGHT} 0%,${RED} 60%,${DEEP} 100%)`, position: "relative", flexShrink: 0 }}>
        <div style={{ position: "absolute", top: 8, left: 12, width: 26, height: 26, borderRadius: "50%", background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={SOFT} strokeWidth="2.5"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
        </div>
        <div style={{ position: "absolute", bottom: 12, left: 12, color: SOFT }}>
          <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 16, lineHeight: 1 }}>MADHOUSE<br />KOROLOVA</div>
          <div style={{ fontSize: 8, marginTop: 4, opacity: 0.85, letterSpacing: 1 }}>SAT 10.06 · BEIRUT</div>
        </div>
      </div>
      <div style={{ padding: 12, color: SOFT, flex: 1, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <span style={{ fontSize: 9, fontWeight: 600, letterSpacing: "0.1em", opacity: 0.5 }}>TICKETS</span>
          <span style={{ fontSize: 8, padding: "2px 7px", borderRadius: 999, background: "rgba(224,74,47,0.18)", color: BRIGHT, fontWeight: 600 }}>92% SOLD</span>
        </div>
        {[{ t: "General Admission", p: "$45" }, { t: "VIP Table", p: "$180" }].map(({ t, p }) => (
          <div key={t} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid rgba(229,212,204,0.08)" }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 600, marginBottom: 1 }}>{t}</div>
              <div style={{ fontSize: 8, opacity: 0.45 }}>Available</div>
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: BRIGHT }}>{p}</div>
          </div>
        ))}
        <button style={{ marginTop: 12, width: "100%", padding: "10px 0", borderRadius: 999, background: BRIGHT, color: SOFT, border: "none", fontWeight: 700, fontSize: 10, cursor: "pointer", fontFamily: BODY }}>Buy Tickets →</button>
      </div>
    </div>
  );
}

function CRMScreen() {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#080404" }}>
      <StatusBar />
      <div style={{ padding: "6px 12px 10px", borderBottom: "1px solid rgba(229,212,204,0.07)" }}>
        <div style={{ fontSize: 9, color: "rgba(229,212,204,0.45)", letterSpacing: "0.1em", marginBottom: 3 }}>CAMPAIGNS</div>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 14, color: SOFT }}>Audience</div>
      </div>
      <div style={{ padding: "10px 10px", flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
        {[{ label: "SMS Blast", sent: "12,400", open: "68%" }, { label: "WhatsApp Drop", sent: "8,200", open: "84%" }, { label: "Email Series", sent: "22,000", open: "41%" }].map(({ label, sent, open }) => (
          <div key={label} style={{ padding: "8px 10px", borderRadius: 8, background: "rgba(170,44,31,0.12)", border: "1px solid rgba(170,44,31,0.2)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
              <span style={{ fontSize: 10, fontWeight: 600, color: SOFT }}>{label}</span>
              <span style={{ fontSize: 7, padding: "2px 6px", borderRadius: 999, background: "rgba(224,74,47,0.2)", color: BRIGHT }}>LIVE</span>
            </div>
            <div style={{ display: "flex", gap: 10, fontSize: 9, color: "rgba(229,212,204,0.55)" }}>
              <span>{sent} sent</span><span style={{ color: "#5cb85c" }}>{open} open</span>
            </div>
          </div>
        ))}
      </div>
      <div style={{ padding: "0 10px 18px" }}>
        <button style={{ width: "100%", padding: "9px 0", borderRadius: 999, background: "rgba(224,74,47,0.15)", color: BRIGHT, border: "1px solid rgba(224,74,47,0.3)", fontWeight: 600, fontSize: 10, cursor: "pointer", fontFamily: BODY }}>+ New Campaign</button>
      </div>
    </div>
  );
}

function DashboardScreen() {
  const bars = [40, 70, 55, 90, 75, 95, 60];
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#060303" }}>
      <StatusBar />
      <div style={{ padding: "6px 12px 8px" }}>
        <div style={{ fontSize: 8, color: "rgba(229,212,204,0.45)", letterSpacing: "0.1em", marginBottom: 2 }}>REVENUE TODAY</div>
        <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 20, color: SOFT }}>$12,480</div>
        <div style={{ fontSize: 9, color: "#5cb85c", marginTop: 1 }}>↑ 24% vs last event</div>
      </div>
      <div style={{ margin: "0 10px 10px", padding: "10px", borderRadius: 10, background: "rgba(170,44,31,0.1)", border: "1px solid rgba(170,44,31,0.15)" }}>
        <div style={{ fontSize: 7, color: "rgba(229,212,204,0.45)", marginBottom: 6, letterSpacing: "0.1em" }}>TICKET SALES / WEEK</div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 40 }}>
          {bars.map((h, i) => (
            <div key={i} style={{ flex: 1, height: `${h}%`, borderRadius: "2px 2px 0 0", background: i === 5 ? BRIGHT : "rgba(224,74,47,0.35)" }} />
          ))}
        </div>
      </div>
      <div style={{ padding: "0 10px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        {[{ l: "Tickets sold", v: "1,240" }, { l: "Gross revenue", v: "$56K" }, { l: "Avg. ticket", v: "$45" }, { l: "Sell-through", v: "94%" }].map(({ l, v }) => (
          <div key={l} style={{ padding: 8, borderRadius: 8, background: "rgba(170,44,31,0.1)", border: "1px solid rgba(170,44,31,0.12)" }}>
            <div style={{ fontSize: 7, color: "rgba(229,212,204,0.45)", marginBottom: 2, letterSpacing: "0.08em" }}>{l.toUpperCase()}</div>
            <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 12, color: SOFT }}>{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PhoneMockup({ tilt = -8, screen = 0 }: { tilt?: number; screen?: number }) {
  const screens = [<FeedScreen key="feed" />, <EventDetailScreen key="ev" />, <CRMScreen key="crm" />, <DashboardScreen key="dash" />];
  return (
    <div style={{ width: 218, height: 454, transform: `rotateZ(${tilt}deg)`, filter: "drop-shadow(0 40px 60px rgba(0,0,0,0.55)) drop-shadow(0 10px 20px rgba(170,44,31,0.3))" }}>
      <div style={{ width: "100%", height: "100%", background: "#0a0202", borderRadius: 38, padding: 5, border: "1.5px solid rgba(229,212,204,0.15)", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", right: -2, top: 100, width: 3, height: 50, background: "rgba(229,212,204,0.2)", borderRadius: "0 2px 2px 0" }} />
        <div style={{ position: "absolute", top: 12, left: "50%", transform: "translateX(-50%)", width: 70, height: 18, borderRadius: 999, background: "#000", zIndex: 10 }} />
        <div style={{ width: "100%", height: "100%", borderRadius: 33, overflow: "hidden", position: "relative", background: "#0a0606" }}>
          {screens.map((s, i) => (
            <div key={i} style={{ position: "absolute", inset: 0, opacity: i === screen ? 1 : 0, transform: i === screen ? "translateY(0)" : (i < screen ? "translateY(-14px)" : "translateY(14px)"), transition: "opacity 0.6s cubic-bezier(.22,1,.36,1), transform 0.6s cubic-bezier(.22,1,.36,1)", pointerEvents: i === screen ? "auto" : "none" }}>{s}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

function LaptopScreenOverview() {
  return (
    <div style={{ width: "100%", height: "100%", background: "linear-gradient(180deg, #2a0c09 0%, #120505 100%)", padding: 12, color: SOFT, display: "grid", gridTemplateColumns: "1.1fr 0.9fr", gap: 10 }}>
      <div style={{ borderRadius: 10, background: "rgba(224,74,47,0.12)", border: "1px solid rgba(224,74,47,0.22)", padding: 10 }}>
        <div style={{ fontSize: 8, opacity: 0.6, letterSpacing: "0.1em", marginBottom: 6 }}>LIVE EVENT TRAFFIC</div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 40 }}>
          {[30, 42, 58, 66, 74, 84, 92, 78, 70].map((h, i) => (
            <div key={i} style={{ flex: 1, height: `${h}%`, background: i > 5 ? BRIGHT : "rgba(224,74,47,0.45)", borderRadius: "2px 2px 0 0" }} />
          ))}
        </div>
      </div>
      <div style={{ display: "grid", gap: 8 }}>
        {[{ l: "Tickets sold", v: "1,240" }, { l: "Revenue", v: "$56K" }].map(({ l, v }) => (
          <div key={l} style={{ borderRadius: 10, padding: 9, background: "rgba(229,212,204,0.08)", border: "1px solid rgba(229,212,204,0.14)" }}>
            <div style={{ fontSize: 7, opacity: 0.6, marginBottom: 3 }}>{l}</div>
            <div style={{ fontFamily: DISPLAY, fontSize: 18, fontWeight: 700 }}>{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function LaptopScreenTickets() {
  return (
    <div style={{ width: "100%", height: "100%", background: "#100404", padding: 12, color: SOFT }}>
      <div style={{ fontSize: 8, opacity: 0.55, letterSpacing: "0.1em", marginBottom: 8 }}>TICKET TIERS</div>
      {[{ n: "General Admission", p: "$45", s: "742 left" }, { n: "VIP Standing", p: "$95", s: "130 left" }, { n: "Table Access", p: "$180", s: "44 left" }].map(r => (
        <div key={r.n} style={{ display: "grid", gridTemplateColumns: "1fr auto auto", alignItems: "center", gap: 10, padding: "9px 0", borderBottom: "1px solid rgba(229,212,204,0.09)" }}>
          <div style={{ fontSize: 10, fontWeight: 600 }}>{r.n}</div>
          <div style={{ fontSize: 10, color: BRIGHT, fontWeight: 700 }}>{r.p}</div>
          <div style={{ fontSize: 8, opacity: 0.55 }}>{r.s}</div>
        </div>
      ))}
    </div>
  );
}

function LaptopScreenCRM() {
  return (
    <div style={{ width: "100%", height: "100%", background: "#0d0404", padding: 12, color: SOFT }}>
      <div style={{ fontSize: 8, opacity: 0.55, letterSpacing: "0.1em", marginBottom: 8 }}>CAMPAIGNS</div>
      <div style={{ display: "grid", gap: 7 }}>
        {[{ n: "SMS Blast", s: "12,400", o: "68%" }, { n: "WhatsApp Drop", s: "8,200", o: "84%" }, { n: "Email Sequence", s: "22,000", o: "41%" }].map(r => (
          <div key={r.n} style={{ borderRadius: 9, background: "rgba(170,44,31,0.12)", border: "1px solid rgba(170,44,31,0.22)", padding: "8px 10px", display: "grid", gridTemplateColumns: "1fr auto auto", gap: 10, alignItems: "center" }}>
            <div style={{ fontSize: 10, fontWeight: 600 }}>{r.n}</div>
            <div style={{ fontSize: 8, opacity: 0.6 }}>{r.s} sent</div>
            <div style={{ fontSize: 8, color: "#67c26f", fontWeight: 700 }}>{r.o}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function LaptopScreenAnalytics() {
  return (
    <div style={{ width: "100%", height: "100%", background: "#080303", padding: 12, color: SOFT, display: "grid", gridTemplateRows: "auto 1fr", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 22 }}>$12,480</span>
        <span style={{ fontSize: 9, color: "#67c26f" }}>+24%</span>
      </div>
      <div style={{ borderRadius: 11, background: "rgba(229,212,204,0.08)", border: "1px solid rgba(229,212,204,0.14)", padding: 10 }}>
        <div style={{ fontSize: 8, opacity: 0.55, marginBottom: 8 }}>Sales heatmap</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
          {Array.from({ length: 28 }, (_, i) => (
            <div key={i} style={{ height: 10, borderRadius: 3, background: `rgba(224,74,47,${0.12 + (i % 7) * 0.09})` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

function LaptopMockup({ tilt = -4, screen = 0 }: { tilt?: number; screen?: number }) {
  const screens = [<LaptopScreenOverview key="ov" />, <LaptopScreenTickets key="ti" />, <LaptopScreenCRM key="crm" />, <LaptopScreenAnalytics key="an" />];
  return (
    <div style={{ width: 270, height: 184, transform: `rotateZ(${tilt}deg)`, filter: "drop-shadow(0 24px 34px rgba(0,0,0,0.52)) drop-shadow(0 8px 16px rgba(170,44,31,0.24))" }}>
      <div style={{ width: "100%", height: 160, borderRadius: 12, background: "#100606", border: "1.5px solid rgba(229,212,204,0.18)", padding: 6, overflow: "hidden" }}>
        <div style={{ width: "100%", height: "100%", borderRadius: 8, overflow: "hidden", position: "relative", background: "#0a0404" }}>
          {screens.map((s, i) => (
            <div key={i} style={{ position: "absolute", inset: 0, opacity: i === screen ? 1 : 0, transform: i === screen ? "translateY(0)" : (i < screen ? "translateY(-10px)" : "translateY(10px)"), transition: "opacity 0.6s cubic-bezier(.22,1,.36,1), transform 0.6s cubic-bezier(.22,1,.36,1)" }}>{s}</div>
          ))}
        </div>
      </div>
      <div style={{ margin: "0 auto", width: "84%", height: 16, borderRadius: "0 0 14px 14px", background: "linear-gradient(180deg, rgba(229,212,204,0.34), rgba(134,114,104,0.25))", border: "1px solid rgba(229,212,204,0.22)", borderTop: "none" }} />
    </div>
  );
}

// ── final scene ───────────────────────────────────────────────────────────────
function NeonScene() {
  // same directional reveal as MiddleScene — replays on scroll in/out, order flips with direction
  const { ref, inView, direction } = useInView<HTMLDivElement>(0.18);
  // cursor tilt for the IAMO logo — same mechanism as the hero ticket; no float/bob.
  const { ref: logoRef, tilt: logoTilt } = useCursorTiltOnElement<HTMLDivElement>(20, 16);
  const isReverse = direction === "up";
  const delays = isReverse
    ? { button: 0, line: 120, h2: 240, logo: 380, topLine: 500 }
    : { topLine: 0, logo: 120, h2: 260, line: 400, button: 540 };
  const reveal = (delay: number, baseTransform = "") => ({
    opacity: inView ? 1 : 0,
    transform: inView
      ? `${baseTransform} translateY(0)`.trim()
      : `${baseTransform} translateY(28px)`.trim(),
    transition: `opacity 720ms cubic-bezier(.22,1,.36,1) ${inView ? delay : 0}ms, transform 720ms cubic-bezier(.22,1,.36,1) ${inView ? delay : 0}ms`,
    willChange: "opacity, transform" as const,
  });
  // cinematic reveal for the logo: slower fade, subtle scale + slide, blur-clears-to-sharp
  const cinematicReveal = (delay: number) => ({
    opacity: inView ? 1 : 0,
    transform: inView ? "translateY(0) scale(1)" : "translateY(24px) scale(0.94)",
    filter: inView
      ? "drop-shadow(0 6px 16px rgba(0,0,0,0.45)) blur(0px)"
      : "drop-shadow(0 6px 16px rgba(0,0,0,0.45)) blur(8px)",
    transition: `opacity 1400ms cubic-bezier(.22,1,.36,1) ${inView ? delay : 0}ms, transform 1400ms cubic-bezier(.22,1,.36,1) ${inView ? delay : 0}ms, filter 1400ms cubic-bezier(.22,1,.36,1) ${inView ? delay : 0}ms`,
    willChange: "opacity, transform, filter" as const,
  });
  return (
    <div ref={ref} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", paddingTop: "clamp(20px, 4vh, 48px)", gap: "4px", position: "relative" }}>
      {/* Horizontal neon slit above the IAMO logo — clone of the line that sits next to
          the "the line's already forming" header (same gradient + box-shadow), at half width. */}
      <div aria-hidden style={{
        width: "clamp(50px, 7vw, 90px)",
        height: 2,
        margin: "0 0 14px 0",
        position: "relative",
        pointerEvents: "none",
        borderRadius: 999,
        background: "linear-gradient(to right, transparent 0%, hsla(0,0%,100%,0.4) 18%, hsla(0,0%,100%,0.95) 42%, rgba(255,255,255,1) 50%, hsla(0,0%,100%,0.95) 58%, hsla(0,0%,100%,0.4) 82%, transparent 100%)",
        boxShadow: "0 0 2px rgba(255,255,255,0.35), 0 1px 3px hsla(355,100%,65%,0.32)",
        ...reveal(delays.topLine),
      }}>
        {/* White sparkles falling from the center-half of the line's bottom edge */}
        <span className="tz-line-sparkle" style={{ top: "100%", left: "30%", animationDelay: "0s" }} />
        <span className="tz-line-sparkle" style={{ top: "100%", left: "44%", animationDelay: "0.55s" }} />
        <span className="tz-line-sparkle" style={{ top: "100%", left: "58%", animationDelay: "1.15s" }} />
        <span className="tz-line-sparkle" style={{ top: "100%", left: "70%", animationDelay: "0.3s" }} />
      </div>
      {/* IAMO logo emblem — same dimensions as the topbar logo (400x128, objectFit:contain).
          Three-layer setup mirrors the hero ticket:
            • OUTER: perspective + ref for cursor-tilt centre (no own transform → bounding rect stable).
            • INNER: cinematic reveal (slow). preserve-3d lets the inner rotation render with perspective.
            • IMG:   3D cursor-tilt rotation, snappy transition. Same mechanism as the hero ticket. */}
      <div
        ref={logoRef}
        style={{
          width: 400,
          height: 128,
          margin: "0 0 2cm 0",
          position: "relative",
          top: "-20px",
          perspective: 1200,
        }}
      >
        <div style={{
          width: "100%",
          height: "100%",
          transformStyle: "preserve-3d" as const,
          ...cinematicReveal(delays.logo),
        }}>
          <img
            src="/im-org/IAMO-LOGO-Emblem-white.png"
            alt="Tazaker"
            draggable={false}
            loading="lazy"
            decoding="async"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain" as const,
              display: "block",
              userSelect: "none" as const,
              transform: `rotateY(${logoTilt.x}deg) rotateX(${-logoTilt.y}deg)`,
              transition: "transform 80ms linear",
              backfaceVisibility: "hidden" as const,
            }}
          />
        </div>
      </div>
      <h2 style={{
        fontFamily: "'MonumentExtended', system-ui, sans-serif",
        fontWeight: 800,
        fontSize: "clamp(7px, 0.85vw, 13px)",
        lineHeight: 1.02,
        letterSpacing: "-0.02em",
        textAlign: "center",
        margin: "0 0 0 0",
        position: "relative",
        top: "30px",
        padding: "0 6vw",
        backgroundImage: "linear-gradient(to bottom, #FFF9E8, #E8D2C2)",
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
        WebkitTextFillColor: "transparent",
        textTransform: "uppercase" as const,
        filter: "drop-shadow(0 1px 1px rgba(0,0,0,0.32)) drop-shadow(0 2px 4px rgba(0,0,0,0.26))",
        ...reveal(delays.h2),
      }}>
        The line's already forming.
      </h2>
      {/* Horizontal clone of the explore search field's vertical neon slit
          (see .explore-search-field-wrap:has(input)::before in index.css).
          Rotated 90°: gradient runs left→right; the red box-shadow glint moves to the bottom. */}
      <div aria-hidden style={{
        width: "clamp(100px, 14vw, 180px)",
        height: 2,
        margin: "0 0 0 0",
        position: "relative",
        top: "30px",
        pointerEvents: "none",
        borderRadius: 999,
        background: "linear-gradient(to right, transparent 0%, hsla(0,0%,100%,0.4) 18%, hsla(0,0%,100%,0.95) 42%, rgba(255,255,255,1) 50%, hsla(0,0%,100%,0.95) 58%, hsla(0,0%,100%,0.4) 82%, transparent 100%)",
        boxShadow: "0 0 2px rgba(255,255,255,0.35), 0 1px 3px hsla(355,100%,65%,0.32)",
        ...reveal(delays.line),
      }} />
      {/* Button is absolutely positioned directly below the logo, so it sits between the
          logo and the header without affecting the flex layout of the rest of the scene. */}
      <Link to="/vendor/auth" aria-label="Become an organizer" style={{ display: "inline-block", lineHeight: 0, position: "absolute", top: "calc(clamp(20px, 4vh, 48px) + 56px)", left: "50%", ...reveal(delays.button, "translateX(-50%)") }}>
        <img
          src="/im-org/becomeOrganizer.webp"
          alt="Become an organizer"
          draggable={false}
          loading="lazy"
          decoding="async"
          style={{ width: 180, height: "auto", display: "block", userSelect: "none", filter: "drop-shadow(0 14px 32px rgba(0,0,0,0.55))", position: "relative", zIndex: 1 }}
        />
        {/* Sparkles emerge from BEHIND the button at its vertical center, drift upward,
            and become visible only after clearing the top edge. */}
        <span className="tz-cta-sparkle" style={{ top: "50%", left: "12%", animationDelay: "0s" }} />
        <span className="tz-cta-sparkle" style={{ top: "50%", left: "26%", animationDelay: "0.55s" }} />
        <span className="tz-cta-sparkle" style={{ top: "50%", left: "42%", animationDelay: "1.1s" }} />
        <span className="tz-cta-sparkle" style={{ top: "50%", left: "58%", animationDelay: "0.3s" }} />
        <span className="tz-cta-sparkle" style={{ top: "50%", left: "74%", animationDelay: "0.85s" }} />
        <span className="tz-cta-sparkle" style={{ top: "50%", left: "88%", animationDelay: "1.45s" }} />
      </Link>
    </div>
  );
}

// ── scene data ────────────────────────────────────────────────────────────────
interface SceneData {
  eyebrow: string;
  eyebrowIcon: JSX.Element;
  title: ReactNode;
  titleFade?: string;
  titleAccent?: ReactNode;
  body: string;
  ctaPrimary?: string;
  ctaGhost?: string;
  // per-scene colour overrides (set via UI builder, hardcoded to survive re-renders)
  h2Color?: string;
  titleColor?: string;
  titleFadeColor?: string;
  titleAccentColor?: string;
  eyebrowColor?: string;
  bodyColor?: string;
  ghostColor?: string;
}

const WAVEFORM_ICON = <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={BRIGHT} strokeWidth="2.2"><path d="M3 12h2l3-9 4 18 3-12 2 6h4" /></svg>;
const SEND_ICON    = <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={BRIGHT} strokeWidth="2.2"><path d="M3 11l18-8-8 18-2-8-8-2z" /></svg>;
const USER_ICON    = <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={BRIGHT} strokeWidth="2.2"><path d="M16 11a4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0" /></svg>;
const CHART_ICON   = <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={BRIGHT} strokeWidth="2.2"><path d="M3 3v18h18M7 14l4-4 4 4 5-7" /></svg>;

const SCENES_EN: SceneData[] = [
  { eyebrow: "For Organizers", eyebrowIcon: WAVEFORM_ICON, title: "Walk in.", titleFade: "The crowd is", titleAccent: "already yours.", body: "TAZAKER is the ticketing platform powering MENA's biggest nights — concerts, festivals, club residencies, private tables. Built for organizers who want to fill the room and own the moment.", ctaPrimary: "Start selling →", ctaGhost: "Watch the demo" },
  // Exposure — near-white heading on dark iamo-scene2 bg
  { eyebrow: "Exposure", eyebrowIcon: SEND_ICON, title: "Unlock Your Event's", titleFade: "Full Potential.", body: "Join a platform that connects you to the right audience, scales with your ambitions, and grows with every ticket you sell.", ctaGhost: "See how listings work",
    h2Color: "rgb(254,254,254)", titleColor: "#f7f7ea", titleFadeColor: "#aa2c1f",
    bodyColor: "rgb(0,0,0)", ghostColor: "rgb(0,0,0)" },
  // CRM — dark red tones on dark-red third-four-scene bg
  { eyebrow: "Capabilities", eyebrowIcon: USER_ICON, title: "Effortless", titleFade: "Control,", titleAccent: <>Lasting <span style={{ color: "#000000" }}>Impact.</span></>, body: "Manage your events through a simple user interface. Track ticket entries, gather attendee data for future retargeting campaigns, monitor daily profit reports, and withdraw partial funds while your event is actively running.", ctaGhost: "Marketing toolkit",
    h2Color: "rgb(117,45,45)", titleColor: "#E5D4CC", titleFadeColor: "#aa2c1f", titleAccentColor: "#3A0D0A",
    eyebrowColor: "rgb(0,0,0)", bodyColor: "rgb(8,8,8)", ghostColor: "rgb(0,0,0)" },
  // Analytics — orange/red heading on pre-last-scene bg
  { eyebrow: "Analytics & Funds", eyebrowIcon: CHART_ICON, title: <>Track Your Event's <span style={{ color: "#AA2C1F" }}>Success</span></>, titleFade: "in Real Time.", body: "Stay connected to every moment with live analytics, audience activity, and performance insights as your event unfolds.", ctaGhost: "More features",
    h2Color: "rgb(238,15,15)", titleColor: "#3A0D0A", titleFadeColor: "#F6F6D6", eyebrowColor: "rgb(0,0,0)" },
];

const SCENES_AR: SceneData[] = [
  { eyebrow: "للمنظّمين", eyebrowIcon: WAVEFORM_ICON, title: "ادخل.", titleFade: "الجمهور", titleAccent: "موجود بالفعل.", body: "تذاكر هي منصة التذاكر التي تُشغّل أكبر الليالي في منطقة الشرق الأوسط — حفلات موسيقية، مهرجانات، نوادٍ ليلية، وطاولات خاصة.", ctaPrimary: "ابدأ البيع ←", ctaGhost: "شاهد العرض التجريبي" },
  { eyebrow: "الوصول", eyebrowIcon: SEND_ICON, title: "بِع حتى النهاية.", titleFade: "وسّع نطاق وصولك", body: "انشر فعاليتك على موقعنا وتطبيقنا — وصول فوري لمئات الآلاف من الحضور في بيروت ودبي والرياض والقاهرة وعمّان.", ctaGhost: "كيف تعمل القوائم" },
  { eyebrow: "التسويق وإدارة العملاء", eyebrowIcon: USER_ICON, title: "تواصل", titleFade: "مع", titleAccent: "جمهورك.", body: "أبقِ عملاءك على اطلاع بفعالياتك القادمة. تواصل معهم عبر SMS وواتساب والبريد الإلكتروني — مقسّمين حسب السلوك والموقع والقيمة.", ctaGhost: "أدوات التسويق" },
  { eyebrow: "التحليلات والأرباح", eyebrowIcon: CHART_ICON, title: "خطّط وأدر", titleFade: "وبِع فعاليتك", titleAccent: "في وقت قياسي.", body: "إيرادات مباشرة، تقسيم الحضور، تتبّع الدخول على لوحة واحدة. تحويلات يومية حتى يصلك المال وأنت لا تزال تبيع.", ctaGhost: "المزيد من الميزات" },
];

// ── contact-us widget: visible only on the final scene (above the scrollbar) ──────
function ContactUsWidget({ visible, isRtl }: { visible: boolean; isRtl: boolean }) {
  return (
    <Link
      to="/contact"
      aria-label="Contact us"
      style={{
        position: "fixed",
        // Sits ~20px above the ProgressRail (rail is centered at 50vh, height 360 → top at 50vh - 180).
        bottom: "calc(50% + 200px)",
        [isRtl ? "left" : "right"]: 28,
        display: "inline-flex",
        alignItems: "center",
        gap: 12,
        zIndex: 38,
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? "auto" : "none",
        transition: "opacity 0.5s ease",
        direction: isRtl ? "rtl" : "ltr",
        textDecoration: "none",
      }}
    >
      <span style={{
        color: SOFT,
        fontFamily: BODY,
        fontSize: 14,
        fontWeight: 500,
        letterSpacing: "0.02em",
        textShadow: "0 1px 4px rgba(0,0,0,0.6)",
      }}>
        Contact us
      </span>
      <span style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 46,
        height: 46,
        borderRadius: "50%",
        border: "2px solid #000",
        background: SOFT,
        color: "#000",
        boxShadow: "0 4px 14px rgba(0,0,0,0.45)",
      }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
        </svg>
      </span>
    </Link>
  );
}

// ── compact footer strip ──────────────────────────────────────────────────────
function OrganizerMiniFooter({ visible, isRtl, t }: { visible: boolean; isRtl: boolean; t: (k: string) => string }) {
  return (
    <div style={{
      position: "fixed", bottom: 0, left: 0, right: 0,
      padding: "12px clamp(16px, 3vw, 32px)",
      display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14,
      background: "linear-gradient(to top, rgba(10,2,2,0.94), rgba(10,2,2,0.55) 65%, transparent)",
      zIndex: 35, pointerEvents: "auto",
      opacity: visible ? 1 : 0,
      transition: "opacity 0.5s ease",
      direction: isRtl ? "rtl" : "ltr",
    }}>
      <img
        src="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png"
        alt="Tazaker"
        draggable={false}
        style={{ height: 9, width: "auto", display: "block", objectFit: "contain", userSelect: "none" }}
      />
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", justifyContent: isRtl ? "flex-start" : "flex-end" }}>
        <Link to="/privacy" style={{ color: "rgba(229,212,204,0.78)", textDecoration: "none", fontSize: 10, letterSpacing: "0.06em", textTransform: "uppercase" }}>{t("footer.privacyPolicy")}</Link>
        <Link to="/cookies" style={{ color: "rgba(229,212,204,0.78)", textDecoration: "none", fontSize: 10, letterSpacing: "0.06em", textTransform: "uppercase" }}>{t("footer.cookiesPolicy")}</Link>
        <span style={{ color: "rgba(229,212,204,0.5)", fontSize: 10 }}>©{new Date().getFullYear()}</span>
      </div>
    </div>
  );
}

// ── top bar ───────────────────────────────────────────────────────────────────
function OrganizerTopBar({ isRtl }: { isRtl: boolean }) {
  return (
    <header className="iam-topbar-fixed" style={{ position: "absolute", top: 0, left: 0, right: 0, width: "100%", zIndex: 90, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none", direction: isRtl ? "rtl" : "ltr" }}>
      <div style={{ width: "100%", padding: "0 8vw 0 0", display: "flex", alignItems: "center", justifyContent: "space-between", pointerEvents: "auto" }}>
        <Link to="/" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none", marginLeft: "-48px" }} aria-label="Tazaker home">
          <img src="/im-org/IAMO-LOGO-Emblem-white.png" alt="tazaker" style={{ width: 400, height: 128, objectFit: "contain", filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.45))" }} />
        </Link>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Link to="/help" style={{ position: "relative", display: "inline-flex", alignItems: "center", color: "rgba(229,212,204,0.9)", textDecoration: "none", fontFamily: BODY, fontSize: 14, fontWeight: 500, letterSpacing: "0.02em" }} className="tz-help-link">
            <span className="tz-help-text">Help</span>
            <span className="tz-help-sparkle" style={{ left: -6, top: -5, animationDelay: "0s" }} />
            <span className="tz-help-sparkle" style={{ right: -7, top: 2, animationDelay: "0.8s" }} />
            <span className="tz-help-sparkle" style={{ left: "48%", bottom: -8, animationDelay: "1.45s" }} />
          </Link>
          <Link to="/get-the-app" style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "11px 18px", borderRadius: 999, textDecoration: "none", color: "#f8e7de", background: "linear-gradient(180deg, rgba(255,255,255,0.1), rgba(229,212,204,0.05))", border: "1px solid rgba(229,212,204,0.3)", boxShadow: "0 10px 24px rgba(0,0,0,0.34), inset 0 0 0 1px rgba(255,255,255,0.08)", fontFamily: BODY, fontSize: 14, fontWeight: 600 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></svg>
            Get the App
          </Link>
          <Link to="/vendor/auth" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "11px 20px", borderRadius: 999, textDecoration: "none", color: SOFT, background: "linear-gradient(165deg, #1e1514 0%, #0f0a0a 100%)", border: "1px solid rgba(255,255,255,0.16)", boxShadow: "0 12px 30px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.05)", fontFamily: BODY, fontSize: 14, fontWeight: 700 }}>
            Login as organizer
          </Link>
        </div>
      </div>
    </header>
  );
}

// ── analytics charts (replaces phone+laptop on the pre-last "Analytics" scene) ─
// • Donut pie: slow continuous rotation; segments fill clockwise from the top
//   as the section scrolls into view. Brand colours, no card background.
//   Hero $-value in the centre and a % label per segment, both counter-rotated
//   via CSS so they stay legible while the pie spins.
// • Line chart: smooth uptrending curve that draws progressively via a clip-path
//   keyed to scroll progress, with Y-axis labels from 10% → 100% on the left
//   and a live red "current %" pill that rides the curve. Numbers are derived
//   from scroll progress so they update rapidly as the user scrolls.
function AnalyticsCharts({ small = false }: { small?: boolean }) {
  const { ref, progress } = useScrollProgress<HTMLDivElement>();
  // Re-map raw progress so the pie fills mostly while the scene is centred in
  // the viewport (not during the entry/exit tails).
  const fill = Math.max(0, Math.min(1, (progress - 0.2) / 0.55));

  // ── pie (donut) geometry ───────────────────────────────────────
  const PIE = small ? 160 : 230;
  const PR  = PIE * 0.42;
  const PIR = PIE * 0.24;
  const PC  = PIE / 2;
  const segs = [
    { v: 38, c: "#E04A2F" },
    { v: 26, c: "#AA2C1F" },
    { v: 22, c: "#6E1B11" },
    { v: 14, c: "#E5D4CC" },
  ];
  const segTotal = segs.reduce((s, x) => s + x.v, 0);
  let cum = 0;
  const segData = segs.map((s) => {
    const start = cum / segTotal;
    cum += s.v;
    return { ...s, start, end: cum / segTotal };
  });
  const arcs = segData.map((s, i) => {
    const visEnd = Math.min(s.end, fill);
    if (visEnd <= s.start + 0.001) return null;
    const a0 = -Math.PI / 2 + s.start * 2 * Math.PI;
    const a1 = -Math.PI / 2 + visEnd  * 2 * Math.PI;
    const big = a1 - a0 > Math.PI ? 1 : 0;
    const x0 = PC + PR  * Math.cos(a0); const y0 = PC + PR  * Math.sin(a0);
    const x1 = PC + PR  * Math.cos(a1); const y1 = PC + PR  * Math.sin(a1);
    const x2 = PC + PIR * Math.cos(a1); const y2 = PC + PIR * Math.sin(a1);
    const x3 = PC + PIR * Math.cos(a0); const y3 = PC + PIR * Math.sin(a0);
    const d = `M ${x0} ${y0} A ${PR} ${PR} 0 ${big} 1 ${x1} ${y1} L ${x2} ${y2} A ${PIR} ${PIR} 0 ${big} 0 ${x3} ${y3} Z`;
    return <path key={i} d={d} fill={s.c} />;
  });
  // Segment % labels at each segment midpoint. CSS counter-rotation keeps the
  // text horizontal even while the pie SVG spins.
  const segLabels = segData.map((s, i) => {
    const mid = (s.start + s.end) / 2;
    const a = -Math.PI / 2 + mid * 2 * Math.PI;
    const r = (PR + PIR) / 2;
    const lx = PC + r * Math.cos(a);
    const ly = PC + r * Math.sin(a);
    const visible = fill >= mid - 0.02;
    return (
      <text
        key={i}
        x={lx} y={ly}
        textAnchor="middle" dominantBaseline="central"
        fontSize={PIE * 0.07}
        fontWeight={800}
        fontFamily="'Inter', sans-serif"
        fill={s.c === "#E5D4CC" ? "#3A0D0A" : "#FFF1E6"}
        opacity={visible ? 1 : 0}
        style={{
          transition: "opacity 280ms ease",
          animation: "tzPieSpinReverse 32s linear infinite",
          transformOrigin: "center center",
          transformBox: "fill-box",
          pointerEvents: "none",
        }}
      >
        {s.v}%
      </text>
    );
  });
  // Hero centre values. revenueK shifts in step with `fill`; the secondary
  // ticket count uses raw `progress` so it keeps ticking right up to the end
  // of the scene, giving the eye two different cadences to follow.
  const revenueK = Math.round(fill * 847);
  const ticketsK = (progress * 12.48).toFixed(1);

  // ── line chart geometry ───────────────────────────────────────
  const LM  = small ? 30 : 38;  // left margin for Y-axis labels
  const RP  = small ? 14 : 18;  // right padding
  const LW  = small ? 290 : 400;
  const LH  = small ? 140 : 175;
  const pad = small ? 12 : 14;
  // Uptrending sample data. ys: 0=top, 1=bottom; tuned to span ~14-96% of the
  // chart's Y range so the line breathes within the 10%–100% labelled scale.
  const ys  = [0.96, 0.88, 0.91, 0.74, 0.6, 0.46, 0.32, 0.16, 0.04];
  const pts = ys.map((y, i) => {
    const x = LM + (i / (ys.length - 1)) * (LW - LM - RP);
    const yPx = pad + y * (LH - 2 * pad);
    return [x, yPx] as const;
  });
  // Quadratic-Bezier smoothing between samples for a flowing curve.
  const linePath = pts.reduce((acc, [x, y], i) => {
    if (i === 0) return `M ${x} ${y}`;
    const [px, py] = pts[i - 1];
    const mx = (px + x) / 2;
    return acc + ` Q ${mx} ${py} ${x} ${y}`;
  }, "");
  const lastX = pts[pts.length - 1][0];
  const firstX = pts[0][0];
  const areaPath = linePath + ` L ${lastX} ${LH - pad} L ${firstX} ${LH - pad} Z`;
  // Marker position: linear interp across sample points, driven by raw scroll.
  const markerIdx = progress * (ys.length - 1);
  const lowI  = Math.min(ys.length - 1, Math.floor(markerIdx));
  const highI = Math.min(ys.length - 1, lowI + 1);
  const t = markerIdx - lowI;
  const [mx0, my0] = pts[lowI];
  const [mx1, my1] = pts[highI];
  const mx = mx0 + (mx1 - mx0) * t;
  const my = my0 + (my1 - my0) * t;
  // Marker Y → % on the labelled 10–100% scale.
  const currentPct = Math.max(10, Math.min(100,
    Math.round(100 - ((my - pad) / (LH - 2 * pad)) * 90)));
  // Y position for a given % on the labelled scale.
  const yPosFor = (p: number) => pad + ((100 - p) / 90) * (LH - 2 * pad);
  // Unique IDs per variant so desktop and mobile can coexist if both ever mount.
  const variant = small ? "m" : "d";
  const clipId   = `tz-line-clip-${variant}`;
  const areaId   = `tz-line-area-${variant}`;
  const strokeId = `tz-line-stroke-${variant}`;
  // Clip the line to the user's scroll progress (drawn area expands left→right).
  const clipW = LM + (LW - LM - RP) * progress + 1;

  return (
    <div ref={ref} style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", gap: small ? 14 : 22, width: "100%",
    }}>
      <svg width={PIE} height={PIE} viewBox={`0 0 ${PIE} ${PIE}`}
           style={{
             overflow: "visible",
             animation: "tzPieSpin 32s linear infinite",
             filter: "drop-shadow(0 10px 26px rgba(0,0,0,0.45))",
           }}>
        {arcs}
        {segLabels}
        {/* Hero centre block — counter-rotates as a group so the SVG spin
            doesn't tumble the text. */}
        <g style={{
          animation: "tzPieSpinReverse 32s linear infinite",
          transformOrigin: "center center",
          transformBox: "fill-box",
        }}>
          <text
            x={PC} y={PC - PIE * 0.085}
            textAnchor="middle" dominantBaseline="central"
            fontSize={PIE * 0.055}
            fontWeight={700}
            fontFamily="'Inter', sans-serif"
            fill="rgba(248,231,222,0.55)"
            letterSpacing="0.18em"
          >
            REVENUE
          </text>
          <text
            x={PC} y={PC - PIE * 0.01}
            textAnchor="middle" dominantBaseline="central"
            fontSize={PIE * 0.16}
            fontWeight={800}
            fontFamily="'Bricolage Grotesque', system-ui, sans-serif"
            fill="#F8E7DE"
            style={{ letterSpacing: "-0.01em" }}
          >
            ${revenueK}K
          </text>
          <text
            x={PC} y={PC + PIE * 0.095}
            textAnchor="middle" dominantBaseline="central"
            fontSize={PIE * 0.05}
            fontWeight={600}
            fontFamily="'Inter', sans-serif"
            fill="rgba(248,231,222,0.6)"
          >
            {ticketsK}K tickets
          </text>
        </g>
      </svg>

      <svg width={LW} height={LH} viewBox={`0 0 ${LW} ${LH}`}
           style={{ overflow: "visible", filter: "drop-shadow(0 10px 22px rgba(0,0,0,0.4))" }}>
        <defs>
          <linearGradient id={areaId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="rgba(224,74,47,0.5)" />
            <stop offset="100%" stopColor="rgba(170,44,31,0)" />
          </linearGradient>
          <linearGradient id={strokeId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%"   stopColor="#AA2C1F" />
            <stop offset="100%" stopColor="#E04A2F" />
          </linearGradient>
          <clipPath id={clipId}>
            <rect x="0" y="0" width={clipW} height={LH} />
          </clipPath>
        </defs>
        {/* Y-axis: 10% bottom → 100% top, with faint dashed gridlines. */}
        {[10, 40, 70, 100].map((p) => (
          <g key={p}>
            <text
              x={LM - 8} y={yPosFor(p)}
              textAnchor="end" dominantBaseline="central"
              fontSize={small ? 9 : 11}
              fontWeight={700}
              fontFamily="'Inter', sans-serif"
              fill="rgba(248,231,222,0.6)"
              letterSpacing="0.06em"
            >
              {p}%
            </text>
            <line
              x1={LM} y1={yPosFor(p)} x2={LW - RP} y2={yPosFor(p)}
              stroke="rgba(248,231,222,0.08)" strokeWidth={1}
              strokeDasharray="2 4"
            />
          </g>
        ))}
        <g clipPath={`url(#${clipId})`}>
          <path d={areaPath} fill={`url(#${areaId})`} />
          <path d={linePath} fill="none"
                stroke={`url(#${strokeId})`}
                strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        {progress > 0.02 && (
          <g>
            <circle cx={mx} cy={my} r={small ? 8 : 10} fill="rgba(224,74,47,0.28)" />
            <circle cx={mx} cy={my} r={small ? 4 : 5}  fill="#FFE9DE" />
            {/* Live % pill — sits above the marker, updates as you scroll. */}
            <g>
              <rect
                x={mx - (small ? 22 : 27)}
                y={my - (small ? 32 : 38)}
                width={small ? 44 : 54}
                height={small ? 19 : 23}
                rx={small ? 10 : 12}
                fill="#AA2C1F"
                stroke="rgba(255,255,255,0.22)" strokeWidth={1}
                style={{ filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.5))" }}
              />
              <text
                x={mx} y={my - (small ? 22.5 : 26.5)}
                textAnchor="middle" dominantBaseline="central"
                fontSize={small ? 11 : 13}
                fontWeight={800}
                fontFamily="'Bricolage Grotesque', system-ui, sans-serif"
                fill="#FFE9DE"
                letterSpacing="-0.01em"
              >
                {currentPct}%
              </text>
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}

// ── middle scene: visual LEFT, text RIGHT ─────────────────────────────────────
function MiddleScene({ scene, screenIndex, isRtl, isLight: isLightProp }: { scene: SceneData; screenIndex: number; isRtl: boolean; isLight?: boolean }) {
  // default: last middle scene (index 2) sits on a light/cream background → dark text.
  // explicit `isLight` prop overrides (e.g. when the cream gradient is replaced by a dark image).
  const isLight = isLightProp ?? (screenIndex === 2);
  const fg = isLight ? DEEP : SOFT;
  const fgMuted = isLight ? "rgba(58,13,10,0.72)" : "rgba(229,212,204,0.78)";
  const pillBg = isLight ? "rgba(58,13,10,0.08)" : "rgba(245,237,231,0.08)";
  const pillBorder = isLight ? "rgba(58,13,10,0.22)" : "rgba(245,237,231,0.18)";
  const ghostBg = isLight ? "rgba(58,13,10,0.08)" : "rgba(245,237,231,0.08)";

  // Replays every time the section enters the viewport. Stagger order is reversed when
  // the user is scrolling UP so the bottom element appears first (since it's what they
  // see first when approaching the scene from below).
  const { ref, inView, direction } = useInView<HTMLDivElement>(0.18);
  const isReverse = direction === "up";
  const delays = isReverse
    ? { visual: 0,   cta: 120, p: 240, h2: 360, pill: 450 }
    : { pill: 0,     h2: 120,  p: 240, cta: 360, visual: 450 };
  const reveal = (delay: number) => ({
    opacity: inView ? 1 : 0,
    transform: inView ? "translateY(0)" : "translateY(28px)",
    // when hiding, drop the per-element delay so all elements fade out together quickly
    transition: `opacity 720ms cubic-bezier(.22,1,.36,1) ${inView ? delay : 0}ms, transform 720ms cubic-bezier(.22,1,.36,1) ${inView ? delay : 0}ms`,
    willChange: "opacity, transform" as const,
  });

  return (
    <div ref={ref} className="iam-middle-grid" style={{
      minHeight: "100vh",
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: "6vw",
      alignItems: "center",
      padding: "80px 8vw",
      direction: isRtl ? "rtl" : "ltr",
    }}>
      {/* LEFT: scene 2 → people image; scene 3 → phone + laptop cluster;
                scene 4 (Analytics / pre-last) → SVG pie + line charts. */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center", ...reveal(delays.visual) }}>
        {screenIndex === 0 ? (
          <img
            src={SCENE2_PEOPLE_SRC}
            alt=""
            draggable={false}
            loading="lazy"
            decoding="async"
            style={{ width: "100%", maxWidth: 560, height: "auto", display: "block", objectFit: "contain", userSelect: "none", filter: "drop-shadow(0 24px 40px rgba(0,0,0,0.45))" }}
          />
        ) : screenIndex === 2 ? (
          <AnalyticsCharts />
        ) : (
          <>
            <LaptopMockup tilt={-4} screen={screenIndex} />
            <PhoneMockup tilt={-8} screen={screenIndex} />
          </>
        )}
      </div>

      {/* RIGHT: text */}
      <div style={{ maxWidth: 560 }}>
        <h2 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "clamp(36px, 4.8vw, 78px)", lineHeight: 1.02, letterSpacing: "-0.02em", color: scene.h2Color || fg, margin: "0 0 20px", ...reveal(delays.h2) }}>
          {scene.titleColor ? <span style={{ color: scene.titleColor }}>{scene.title}</span> : scene.title}{" "}
          {scene.titleFade && <span style={{ color: scene.titleFadeColor || (isLight ? "rgba(58,13,10,0.28)" : "rgba(229,212,204,0.3)") }}>{scene.titleFade} </span>}
          {scene.titleAccent && <span style={{ color: scene.titleAccentColor || BRIGHT }}>{scene.titleAccent}</span>}
        </h2>
        <p style={{ fontFamily: BODY, fontSize: "clamp(14px, 1.1vw, 18px)", lineHeight: 1.6, color: scene.bodyColor || fgMuted, maxWidth: 480, marginBottom: 28, ...reveal(delays.p) }}>
          {scene.body}
        </p>
        {scene.ctaPrimary && (
          <div style={{ display: "flex", gap: 12, justifyContent: isRtl ? "flex-end" : "flex-start", flexWrap: "wrap", ...reveal(delays.cta) }}>
            <Link to="/vendor/auth" style={{ display: "inline-flex", alignItems: "center", padding: "14px 24px", borderRadius: 999, background: BRIGHT, color: SOFT, textDecoration: "none", fontWeight: 600, fontSize: 13, fontFamily: BODY, boxShadow: "0 12px 36px rgba(224,74,47,0.35)" }}>
              {scene.ctaPrimary}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

// ── progress rail ─────────────────────────────────────────────────────────────
function ProgressRail({ normalized, isRtl, scrollMax, atBottom }: { normalized: number; isRtl: boolean; scrollMax: number; atBottom: boolean }) {
  const tubeHeight = 360;
  // laneBottom: 0 so the capsule's max position reaches the tube's bottom edge.
  // The lane's existing mask still fades the bottom out visually — the capsule
  // travels into that faded region, exactly per the requested behavior.
  const laneTop = 12; const laneBottom = 0;
  const laneHeight = tubeHeight - laneTop - laneBottom;
  const crowdStackHeight = 82; const crowdCapsuleHeight = crowdStackHeight + 14;
  const crowdTravel = Math.max(0, laneHeight - crowdCapsuleHeight);

  // ── drag-to-scroll ─────────────────────────────────────────────────
  // Decouple the capsule's visual position from the scroll round-trip while dragging:
  // pointermove → scrollTo → scroll event → RAF → useScrollY → re-render is ~1-2 frames
  // of lag. Instead, set `dragOffset` directly from the pointer (instant visual update)
  // and let `scrollTo` run as a side effect. When not dragging, fall back to the
  // scroll-derived position. Same RAF that schedules React's render also paints, so
  // the capsule tracks the cursor 1:1.
  const laneRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState<number | null>(null);
  const grabOffsetRef = useRef(0);          // pointer Y inside the capsule at grab time
  const pendingClientYRef = useRef<number | null>(null);
  const rafRef = useRef(0);

  const baseOffset = normalized * crowdTravel;
  const crowdOffset = dragOffset !== null ? dragOffset : baseOffset;
  const lineInset = 6; const lineGap = 4;
  const topLineHeight = Math.max(0, crowdOffset - lineGap);
  const bottomLineTop = crowdOffset + crowdCapsuleHeight + lineGap;
  const bottomLineHeight = Math.max(0, laneHeight - lineInset - bottomLineTop);

  // RAF-coalesced update: high-frequency pointermove (120-240Hz) won't outpace paint.
  const flushPointer = () => {
    rafRef.current = 0;
    const clientY = pendingClientYRef.current;
    if (clientY == null) return;
    const lane = laneRef.current;
    if (!lane || crowdTravel <= 0 || scrollMax <= 0) return;
    const rect = lane.getBoundingClientRect();
    const top = clientY - rect.top - grabOffsetRef.current;
    const clamped = Math.max(0, Math.min(crowdTravel, top));
    setDragOffset(clamped);
    // `behavior: "instant"` bypasses the global `html { scroll-behavior: smooth }`
    // set in index.css — otherwise scrollTo animates and the page lags behind the
    // cursor during drag.
    window.scrollTo({ top: (clamped / crowdTravel) * scrollMax, behavior: "instant" as ScrollBehavior });
  };

  const onCapsulePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const capsuleRect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    grabOffsetRef.current = e.clientY - capsuleRect.top;
    setDragging(true);
    setDragOffset(baseOffset);
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch (_) {}
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      pendingClientYRef.current = e.clientY;
      if (!rafRef.current) rafRef.current = requestAnimationFrame(flushPointer);
    };
    const onUp = () => {
      if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = 0; }
      setDragging(false);
      setDragOffset(null);
      pendingClientYRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragging, crowdTravel, scrollMax]);

  const personIcon = (id: number, dim = false) => (
    <svg key={id} viewBox="0 0 24 24" width="14" height="14" aria-hidden style={{ opacity: dim ? 0.52 : 0.88 }}>
      <circle cx="12" cy="6.5" r="3.2" fill={dim ? "rgba(229,212,204,0.6)" : SOFT} />
      <path d="M6.2 20c0-3.2 2.6-5.8 5.8-5.8s5.8 2.6 5.8 5.8" fill="none" stroke={dim ? "rgba(229,212,204,0.6)" : SOFT} strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );

  return (
    <div style={{ position: "fixed", [isRtl ? "left" : "right"]: 24, top: "50%", transform: "translateY(-50%)", zIndex: 50, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      <div style={{ width: 36, height: tubeHeight, borderRadius: 999, border: "1px solid rgba(229,212,204,0.24)", background: "linear-gradient(180deg, rgba(58,13,10,0.55), rgba(10,2,2,0.66))", boxShadow: "inset 0 0 0 1px rgba(229,212,204,0.08), 0 10px 24px rgba(0,0,0,0.35)", overflow: "hidden", position: "relative", pointerEvents: "none" }}>
        {/* Bottom glow — two stacked layers cross-fading via opacity so the color
            switch when the user hits page bottom is a smooth transition rather than
            a hard snap. CSS can't transition gradient color stops directly. */}
        <div aria-hidden style={{ position: "absolute", left: "50%", bottom: 5, width: 24, height: 30, transform: "translateX(-50%)", borderRadius: "50%", background: "radial-gradient(ellipse 12px 18px at 50% 86%, rgba(255,253,240,0.72) 0%, rgba(255,225,168,0.42) 36%, rgba(255,182,104,0.25) 64%, rgba(255,142,88,0.1) 82%, transparent 100%)", filter: "blur(1px)", mixBlendMode: "screen", pointerEvents: "none", zIndex: 0, opacity: atBottom ? 0 : 1, transition: "opacity 220ms ease" }} />
        <div aria-hidden style={{ position: "absolute", left: "50%", bottom: 5, width: 24, height: 30, transform: "translateX(-50%)", borderRadius: "50%", background: "radial-gradient(ellipse 12px 18px at 50% 86%, rgba(170,44,31,0.85) 0%, rgba(170,44,31,0.55) 36%, rgba(170,44,31,0.32) 64%, rgba(170,44,31,0.12) 82%, transparent 100%)", filter: "blur(1px)", mixBlendMode: "screen", pointerEvents: "none", zIndex: 0, opacity: atBottom ? 1 : 0, transition: "opacity 220ms ease" }} />
        <div ref={laneRef} style={{ position: "absolute", inset: `${laneTop}px 8px ${laneBottom}px`, borderRadius: "999px 999px 8px 8px", background: "linear-gradient(180deg, rgba(229,212,204,0.14), rgba(229,212,204,0.04))", border: "1px solid rgba(229,212,204,0.16)", borderBottom: "none", overflow: "hidden", WebkitMaskImage: "linear-gradient(180deg, #000 0%, #000 82%, rgba(0,0,0,0.62) 92%, transparent 100%)", maskImage: "linear-gradient(180deg, #000 0%, #000 82%, rgba(0,0,0,0.62) 92%, transparent 100%)" }}>
          <div style={{ position: "absolute", left: "50%", top: lineInset, width: 4, height: topLineHeight, transform: "translateX(-50%)", borderRadius: 999, background: "linear-gradient(180deg, rgba(229,212,204,0.22), rgba(229,212,204,0.06))" }} />
          <div style={{ position: "absolute", left: "50%", top: bottomLineTop, width: 4, height: bottomLineHeight, transform: "translateX(-50%)", borderRadius: 999, background: "linear-gradient(180deg, rgba(229,212,204,0.22), rgba(229,212,204,0.06))" }} />
          <div
            onPointerDown={onCapsulePointerDown}
            style={{
              position: "absolute", left: "50%", top: 0,
              transform: `translate(-50%, ${crowdOffset}px)`,
              transition: dragging ? "none" : "transform 520ms cubic-bezier(.22,1,.36,1)",
              width: 18, height: crowdCapsuleHeight, borderRadius: 999,
              border: "1px solid rgba(229,212,204,0.26)",
              background: "linear-gradient(180deg, rgba(229,212,204,0.2), rgba(229,212,204,0.08))",
              boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.05)",
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6,
              cursor: dragging ? "grabbing" : "grab",
              pointerEvents: "auto",
              touchAction: "none",
            }}
          >
            {[0, 1, 2, 3, 4].map(p => personIcon(p, p > 2))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── desktop page ──────────────────────────────────────────────────────────────
function IAmOrganizerDesktop() {
  const { dir, t } = useLanguage();
  const isRtl = dir === "rtl";
  const scenes = isRtl ? SCENES_AR : SCENES_EN;
  const scrollY = useScrollY();
  // Ref-based cursor tilt: pivots around the ticket's real on-screen centre (read from
  // getBoundingClientRect) so it stays accurate as the page scrolls — replaces the old
  // hard-coded-coordinate useCursorTilt.
  const { ref: ticketRef, tilt: cursorTilt } = useCursorTiltOnElement<HTMLDivElement>(35, 28);
  // Fidget-tilt: grab the ticket and pull a corner; releases spring back to 0.
  const { rot: dragRot, grabbing, onPointerDown: ticketGrab, grabPos } = useDraggableTicket();
  // Pivot logic depends on whether the user grabbed a corner or an edge:
  //   • Corner grab → pivot at the OPPOSING corner so the grabbed corner is the
  //                    one that swings (drag pulls that corner toward the cursor).
  //   • Edge grab   → pivot at the GRABBED edge so the OPPOSING edge swings
  //                    (drag along that edge hinges the rest of the card).
  // "Edge" means one axis of `grabPos` is meaningfully larger than the other;
  // anywhere ambiguous falls back to the corner rule.
  const _absX = Math.abs(grabPos.x);
  const _absY = Math.abs(grabPos.y);
  const yEdge = _absY > _absX + 0.3 && _absY > 0.4;
  const xEdge = _absX > _absY + 0.3 && _absX > 0.4;
  const dragOriginX = yEdge ? 50 : xEdge ? ((grabPos.x + 1) / 2) * 100 : ((1 - grabPos.x) / 2) * 100;
  const dragOriginY = xEdge ? 50 : yEdge ? ((grabPos.y + 1) / 2) * 100 : ((1 - grabPos.y) / 2) * 100;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("iam-organizer-no-native-scrollbar");
    document.body.classList.add("iam-organizer-no-native-scrollbar");
    document.body.style.overflowX = "hidden";
    return () => {
      root.classList.remove("iam-organizer-no-native-scrollbar");
      document.body.classList.remove("iam-organizer-no-native-scrollbar");
      document.body.style.overflowX = "";
    };
  }, []);

  // The first section is 200vh tall with sticky content.
  // Ticket flip: completes a full 360 within the first viewport-height of scroll.
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const flipRaw   = Math.min(1, Math.max(0, scrollY / (vh * 0.9)));
  const flipEased = 1 - Math.pow(1 - Math.min(1, flipRaw / 0.62), 3);
  const ticketRotate = 180 * flipEased;

  // Progress rail: normalized 0→1 across the actual scrollable range so the
  // indicator hits the tube's bottom exactly when the user reaches page bottom
  // (the previous `vh * 5` was a rough estimate and could stop short or overshoot).
  const docHeight = typeof document !== "undefined" ? document.documentElement.scrollHeight : 0;
  const maxScroll = Math.max(0, docHeight - vh);
  const totalScrollH = maxScroll || vh * 5;
  const normalized = totalScrollH > 0 ? Math.min(1, scrollY / totalScrollH) : 0;

  // Footer is visible only at the page extremes: when the user is near the very top
  // (still has the page header in view) and again just before they reach the bottom.
  // It fades out as soon as they start scrolling down through the middle of the page.
  const nearTop = scrollY < 100;
  const nearBottom = maxScroll > 0 && scrollY >= maxScroll - 200;
  const footerVisible = nearTop || nearBottom;
  const contactVisible = maxScroll > 0 && scrollY >= maxScroll - 80;
  // Tight check (2px tolerance for sub-pixel rounding) — triggers the red glow
  // in the progress rail only when the user has fully reached page bottom.
  const atPageBottom = maxScroll > 0 && scrollY >= maxScroll - 2;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;500;600;700;800&display=swap');
        html.iam-organizer-no-native-scrollbar,
        body.iam-organizer-no-native-scrollbar { scrollbar-width: none; -ms-overflow-style: none; }
        html.iam-organizer-no-native-scrollbar::-webkit-scrollbar,
        body.iam-organizer-no-native-scrollbar::-webkit-scrollbar { display: none; width: 0; height: 0; }
        .iam-topbar-fixed {
          position: absolute !important;
          top: 0 !important;
          left: 0 !important;
          right: 0 !important;
          width: 100% !important;
          z-index: 90 !important;
        }
        @keyframes tzHelpGlow {
          0%, 100% { color: rgba(229,212,204,0.9); text-shadow: none; }
          50% { color: rgba(255,245,239,0.98); text-shadow: 0 0 8px rgba(255,255,255,0.55), 0 0 16px rgba(255,206,170,0.26); }
        }
        @keyframes tzHelpSparkleFloat {
          0% { opacity: 0; transform: translateY(5px) scale(0.55); }
          18% { opacity: 0.9; transform: translateY(0) scale(1); }
          64% { opacity: 0.45; transform: translateY(-6px) scale(0.82); }
          100% { opacity: 0; transform: translateY(-10px) scale(0.45); }
        }
        .tz-help-link .tz-help-text { animation: tzHelpGlow 2.6s ease-in-out infinite; }
        .tz-help-link .tz-help-sparkle { position: absolute; width: 3px; height: 3px; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,208,171,0.7) 54%, rgba(255,208,171,0) 100%); box-shadow: 0 0 6px rgba(255,255,255,0.5); pointer-events: none; animation: tzHelpSparkleFloat 2.3s ease-out infinite; }
        /* CTA button sparkles — same dot visuals as .tz-help-sparkle, but they originate
           BEHIND the button image (z-index: 0 vs img's z-index: 1) at vertical center, then
           travel upward and fade in only after clearing the button's top edge. */
        .tz-cta-sparkle { position: absolute; width: 3px; height: 3px; border-radius: 50%; background: radial-gradient(circle, rgba(255,50,60,1) 0%, rgba(190,18,28,0.75) 52%, rgba(140,10,20,0) 100%); box-shadow: 0 0 6px rgba(220,30,40,0.7); pointer-events: none; z-index: 0; animation: tzCtaSparkleEmerge 2.4s ease-out infinite; }
        @keyframes tzCtaSparkleEmerge {
          0%   { opacity: 0;    transform: translateY(0)     scale(0.55); }
          25%  { opacity: 0;    transform: translateY(-14px) scale(0.7); }
          45%  { opacity: 0.9;  transform: translateY(-28px) scale(1); }
          70%  { opacity: 0.5;  transform: translateY(-44px) scale(0.85); }
          100% { opacity: 0;    transform: translateY(-60px) scale(0.45); }
        }
        /* White sparkles that fall from outside the bottom edge of the top neon line.
           Same dot visuals as the CTA sparkles but white-only, and travel DOWNWARD. */
        .tz-line-sparkle { position: absolute; width: 3px; height: 3px; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(255,255,255,0.7) 50%, rgba(255,255,255,0) 100%); box-shadow: 0 0 6px rgba(255,255,255,0.65); pointer-events: none; animation: tzLineSparkleDrop 2.4s ease-out infinite; }
        @keyframes tzLineSparkleDrop {
          0%   { opacity: 0;    transform: translateY(0)    scale(0.55); }
          25%  { opacity: 0;    transform: translateY(8px)  scale(0.7); }
          45%  { opacity: 0.9;  transform: translateY(18px) scale(1); }
          70%  { opacity: 0.5;  transform: translateY(32px) scale(0.85); }
          100% { opacity: 0;    transform: translateY(48px) scale(0.45); }
        }
        @keyframes tzScrollPulse {
          0%, 100% { transform: scaleY(0.5); opacity: 0.3; }
          50% { transform: scaleY(1); opacity: 1; }
        }
        @keyframes tzTicketBob {
          0%,100% { transform: translateY(0px)   rotate(0.3deg); }
          50%     { transform: translateY(-18px)  rotate(-0.3deg); }
        }
        /* Slow continuous rotation for the analytics donut pie. */
        @keyframes tzPieSpin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        /* Counter-rotation for pie labels / hero text — keeps them upright
           while the pie SVG spins. Same 32s/linear timing as tzPieSpin so the
           two animations cancel out exactly. */
        @keyframes tzPieSpinReverse {
          from { transform: rotate(0deg); }
          to   { transform: rotate(-360deg); }
        }
        /* responsive: stack to single column on mobile */
        @media (max-width: 900px) {
          .iam-first-grid, .iam-middle-grid {
            grid-template-columns: 1fr !important;
            padding: 80px 6vw 60px !important;
            gap: 40px !important;
          }
        }
      `}</style>

      <OrganizerTopBar isRtl={isRtl} />

      {/* ── SCENE 0: ticket + intro ────────────────────────────────────── */}
      {/* height: 200vh — sticky div covers first 100vh; section bg fills the rest */}
      <section style={{
        height: "200vh", position: "relative",
        /* continuation gradient: matches image's left-side orange → dark red → MIDDLE_BG[0] */
        background: "linear-gradient(to bottom, #bf4018 0%, #8a1a0e 28%, #4a0e08 55%, #1a0502 80%, #0a0202 100%)",
      }}>
        {/* lower-half background: covers the second 100vh of this section (revealed after sticky exits) */}
        {/* extends up and sits ABOVE the sticky so its feathered top blends directly into the first image
            (no exposed section gradient → no dark band). bg anchored bottom so content doesn't shift. */}
        <div aria-hidden style={{
          position: "absolute", top: "calc(100vh - 80px)", left: 0, right: 0, height: "calc(100vh + 80px)",
          backgroundImage: `url("${FIRST_SCENE_LOWER_BG_SRC}")`,
          backgroundSize: "cover", backgroundPosition: "center bottom",
          backgroundRepeat: "no-repeat",
          zIndex: 3, pointerEvents: "none",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0px, #000 80px)",
          maskImage: "linear-gradient(to bottom, transparent 0px, #000 80px)",
        }} />
        {/* Strong-but-short white glow hugging the BOTTOM border of iamo-scene2.png.
            Full-width linear gradient; bright at the very bottom, fades quickly upward
            into the image. Sits above the bg image (z=3), below scene-2 content (z=4). */}
        <div aria-hidden style={{
          position: "absolute", bottom: 0, left: 0, right: 0,
          height: "min(12vh, 90px)",
          background: "linear-gradient(to top, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.7) 12%, rgba(255,255,255,0.4) 30%, rgba(255,255,255,0.18) 55%, rgba(255,255,255,0.06) 78%, transparent 100%)",
          filter: "blur(6px)",
          zIndex: 3, pointerEvents: "none",
        }} />
        {/* Soft white corner glow — bottom-left of iamo-scene2.png.
            Three stacked layers (alpha-composited):
              1) corner radial bloom — has a small SOLID-white plateau (0-6%) so the very
                 corner reads as flat pure white before the smooth falloff begins.
              2) wide-but-short ellipse hugging the BOTTOM edge (bright bottom border).
              3) narrow-but-short ellipse hugging the LEFT edge — limited vertical reach so
                 the glow no longer climbs far up the left border.
            Sits above the bg image (z=3) and below scene-2 content (z=4). */}
        <div aria-hidden style={{
          position: "absolute", left: 0, bottom: 0,
          width: "min(48vw, 640px)", height: "min(48vw, 640px)",
          background: [
            "radial-gradient(circle at 0% 100%, rgba(255,255,255,1) 0%, rgba(255,255,255,1) 6%, rgba(255,255,255,0.75) 14%, rgba(255,255,255,0.42) 30%, rgba(255,255,255,0.18) 52%, rgba(255,255,255,0.06) 74%, transparent 95%)",
            "radial-gradient(ellipse 50% 12% at 0% 100%, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.55) 25%, rgba(255,255,255,0.18) 55%, transparent 90%)",
            "radial-gradient(ellipse 12% 22% at 0% 100%, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.55) 25%, rgba(255,255,255,0.18) 55%, transparent 90%)",
          ].join(", "),
          filter: "blur(8px)",
          zIndex: 3, pointerEvents: "none",
        }} />
        {/* noise texture over the full section (visible in the lower 100vh after sticky exits) */}
        <div aria-hidden style={{
          position: "absolute", inset: 0, zIndex: 1, pointerEvents: "none",
          opacity: 0.22, mixBlendMode: "overlay",
          backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.5 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>\")",
        }} />
        <div style={{
          position: "sticky", top: 0, height: "100vh", overflow: "hidden", zIndex: 2,
          backgroundImage: `url("${FIRST_SCENE_BG_SRC}")`,
          backgroundSize: "cover", backgroundPosition: "center",
        }}>
          {/* film grain overlay */}
          <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: 0.18, mixBlendMode: "overlay", zIndex: 5, backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.5 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>\")" }} />

          <div className="iam-first-grid" style={{
            position: "relative", zIndex: 10,
            height: "100%", display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "6vw", alignItems: "center", padding: "0 8vw",
            direction: isRtl ? "rtl" : "ltr",
          }}>
            {/* LEFT: intro text */}
            <div style={{ maxWidth: 560, textAlign: isRtl ? "right" : "left" }}>
              <h2 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "clamp(24px, 3.1vw, 52px)", lineHeight: 1.05, letterSpacing: "-0.02em", color: "#F6F6D6", margin: "0 0 20px" }}>
                {isRtl ? "ابدأ بقوة." : <>Ignite Experiences.<br />Elevate Success.</>}
              </h2>
              <p style={{ fontFamily: BODY, fontSize: "clamp(14px, 1.1vw, 18px)", lineHeight: 1.62, color: "rgba(229,212,204,0.78)", maxWidth: 480, marginBottom: 28 }}>
                {isRtl
                  ? "أنشئ صفحتك، أطلق مبيعاتك، واجعل جمهورك يدخل التجربة من أول ثانية."
                  : "Launch your event journey with effortless ticketing operations and unforgettable audience engagement."}
              </p>
              <Link to="/vendor/auth" style={{ display: "inline-flex", alignItems: "center", padding: "14px 24px", borderRadius: 999, background: "linear-gradient(180deg, rgba(255,255,255,0.1), rgba(229,212,204,0.05))", color: "#f8e7de", textDecoration: "none", fontWeight: 600, fontSize: 13, fontFamily: BODY, border: "1px solid rgba(229,212,204,0.3)", boxShadow: "0 10px 24px rgba(0,0,0,0.34), inset 0 0 0 1px rgba(255,255,255,0.08)" }}>
                {isRtl ? "ابدأ البيع ←" : "Get Started"}
              </Link>
            </div>

            {/* RIGHT: ticket with flip */}
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", perspective: 1400 }}>
              <div
                ref={ticketRef}
                onPointerDown={ticketGrab}
                style={{
                  width: "min(40vw, 620px)",
                  aspectRatio: "3 / 2",
                  position: "relative",
                  cursor: grabbing ? "grabbing" : "grab",
                  touchAction: "none",
                  userSelect: "none",
                }}
              >
                {/* floating ground shadow — shifts subtly with cursor */}
                <div aria-hidden style={{
                  position: "absolute", left: "10%", right: "10%", bottom: "-9%", height: "16%",
                  borderRadius: "50%",
                  background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.38) 32%, rgba(0,0,0,0.15) 58%, rgba(0,0,0,0) 78%)",
                  filter: "blur(18px)",
                  transform: `translateX(${cursorTilt.x * 3}px) scaleX(${1 - flipEased * 0.18 + Math.abs(cursorTilt.x) * 0.008}) scaleY(${1 - flipEased * 0.25}) translateY(${flipEased * 8}px)`,
                  opacity: 0.9 - flipEased * 0.25,
                  pointerEvents: "none", zIndex: 0,
                }} />
                {/* bob wrapper — gentle float animation */}
                <div style={{
                  width: "100%", height: "100%",
                  animation: "tzTicketBob 3.8s ease-in-out infinite",
                }}>
                  {/* DRAG-tilt wrapper — applies only the grab/drag rotation, pivoted
                      from the corner opposing the grab so the grabbed corner is the
                      one that swings. This wrapper sits OUTSIDE the flip wrapper so
                      its transform-origin stays in screen-aligned coords regardless of
                      the flip state. */}
                  <div style={{
                    width: "100%", height: "100%", position: "relative",
                    transformStyle: "preserve-3d",
                    transformOrigin: `${dragOriginX}% ${dragOriginY}%`,
                    transform: `rotateY(${dragRot.y}deg) rotateX(${dragRot.x}deg)`,
                    transition: "transform-origin 180ms ease",
                  }}>
                    {/* flip + cursor-tilt wrapper — keeps its default centre origin
                        so the page-scroll flip and the cursor-following tilt continue
                        pivoting from the centre, not the grabbed corner. */}
                    <div style={{
                      width: "100%", height: "100%", position: "relative",
                      transformStyle: "preserve-3d",
                      transform: `rotateY(${ticketRotate + cursorTilt.x}deg) rotateX(${10 - flipEased * 7 + cursorTilt.y}deg) rotate(-6deg)`,
                      transition: "transform 60ms linear",
                    }}>
                      <img
                        src={HERO_TICKET_SRC}
                        alt="Tazaker ticket"
                        draggable={false}
                        loading="eager"
                        fetchPriority="high"
                        decoding="async"
                        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", display: "block", backfaceVisibility: "hidden", userSelect: "none", pointerEvents: "none" }}
                      />
                      {/* Back face — mirrors the front, rotated 180° around Y. Without this, the
                          ticket disappears mid-flip when the camera sees its edge-on backface. */}
                      <img
                        src={HERO_TICKET_SRC}
                        alt=""
                        aria-hidden
                        draggable={false}
                        loading="eager"
                        decoding="async"
                        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", display: "block", backfaceVisibility: "hidden", userSelect: "none", pointerEvents: "none", transform: "rotateY(180deg)" }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* SCENE 2 content (phone + laptop widgets + headers) overlaid on the iamo-scene2.png
            area of this section. Sits above the lower bg image (z=3) at z=4. */}
        <div style={{ position: "absolute", top: "100vh", left: 0, right: 0, bottom: 0, zIndex: 4 }}>
          <MiddleScene scene={scenes[1]} screenIndex={0} isRtl={isRtl} isLight={false} />
        </div>
      </section>

      {/* ── SCENE 3: third-four-scene.png, with soft top cross-fade into iamo-scene2.png ── */}
      {/* section overlaps the previous one by 80px (marginTop) + paddingTop keeps content in place;
          the bg is a separate masked layer so the fade affects only the image, not the content. */}
      <section style={{
        position: "relative",
        marginTop: "-80px",
        paddingTop: "80px",
      }}>
        <div aria-hidden style={{
          position: "absolute", inset: 0,
          backgroundImage: `url("${THIRD_FOUR_SCENE_BG_SRC}")`,
          backgroundSize: "cover",
          backgroundPosition: "center bottom",
          backgroundRepeat: "no-repeat",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0px, #000 80px)",
          maskImage: "linear-gradient(to bottom, transparent 0px, #000 80px)",
          zIndex: 0,
        }} />
        {/* Strong-but-short white glow hugging the TOP border of third-four-scene.png.
            Positioned at top: 80px — exactly where the cross-fade mask reaches full opacity
            (i.e. the visible "top edge" of the image). Bright at the top, fades quickly down. */}
        <div aria-hidden style={{
          position: "absolute", top: "80px", left: 0, right: 0,
          height: "min(12vh, 90px)",
          background: "linear-gradient(to bottom, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.7) 12%, rgba(255,255,255,0.4) 30%, rgba(255,255,255,0.18) 55%, rgba(255,255,255,0.06) 78%, transparent 100%)",
          filter: "blur(6px)",
          zIndex: 0, pointerEvents: "none",
        }} />
        {/* Bridge glow — spans the seam between iamo-scene2.png and third-four-scene.png.
            Sits in scene 3's stacking context but extends upward past the section top so it
            visually crosses into section 0's bottom. Bell-curve gradient with heavy blur:
            single continuous white band that masks the image-to-image transition. */}
        <div aria-hidden style={{
          position: "absolute", top: "-50px", left: 0, right: 0,
          height: "260px",
          background: "linear-gradient(to bottom, transparent 0%, rgba(255,255,255,0.35) 20%, rgba(255,255,255,0.75) 38%, rgba(255,255,255,0.92) 48%, rgba(255,255,255,0.95) 50%, rgba(255,255,255,0.92) 52%, rgba(255,255,255,0.75) 62%, rgba(255,255,255,0.35) 80%, transparent 100%)",
          filter: "blur(14px)",
          zIndex: 4, pointerEvents: "none",
        }} />
        <div style={{ position: "relative", zIndex: 1 }}>
          <MiddleScene scene={scenes[2]} screenIndex={1} isRtl={isRtl} isLight={false} />
        </div>
      </section>

      {/* ── SCENE 4: pre-last-scene.png ("Plan, manage & sell your event"), with soft top cross-fade into third-four-scene.png ── */}
      <section style={{
        position: "relative",
        marginTop: "-80px",
        paddingTop: "80px",
      }}>
        <div aria-hidden style={{
          position: "absolute", inset: 0,
          backgroundImage: `url("${PRE_LAST_SCENE_BG_SRC}")`,
          backgroundSize: "cover",
          backgroundPosition: "center bottom",
          backgroundRepeat: "no-repeat",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0px, #000 80px)",
          maskImage: "linear-gradient(to bottom, transparent 0px, #000 80px)",
          zIndex: 0,
        }} />
        <div style={{ position: "relative", zIndex: 1 }}>
          <MiddleScene scene={scenes[3]} screenIndex={2} isRtl={isRtl} isLight={false} />
        </div>
      </section>

      {/* ── FINAL SCENE ───────────────────────────────────────────────── */}
      <section style={{
        backgroundImage: `url("${LAST_SCENE_BG_SRC}")`,
        backgroundSize: "cover", backgroundPosition: "center",
        position: "relative",
      }}>
        <NeonScene />
      </section>

      {/* fixed UI chrome */}
      <ProgressRail normalized={normalized} isRtl={isRtl} scrollMax={totalScrollH} atBottom={atPageBottom} />
      <OrganizerMiniFooter visible={footerVisible} isRtl={isRtl} t={t} />
      <ContactUsWidget visible={contactVisible} isRtl={isRtl} />
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MOBILE LAYOUT
// Self-contained mobile rewrite — desktop layout uses fixed widths (400px logo,
// 218×454 phone, 270×184 laptop, 200vh sticky hero) that don't fit a phone
// viewport. Mobile drops the ProgressRail entirely, swaps in a compact top bar,
// stacks every scene to a single column, and shrinks mockups proportionally.
// Reuses shared building blocks: PhoneMockup, scene data, asset constants,
// OrganizerMiniFooter, ContactUsWidget, useDraggableTicket, useInView, useScrollY.
// ─────────────────────────────────────────────────────────────────────────────

function MobileTopBar({ isRtl }: { isRtl: boolean }) {
  return (
    <header style={{
      position: "absolute", top: 0, left: 0, right: 0, width: "100%",
      zIndex: 90, padding: "10px 14px",
      display: "flex", alignItems: "center", justifyContent: "space-between",
      direction: isRtl ? "rtl" : "ltr",
      pointerEvents: "auto",
    }}>
      <Link to="/" aria-label="Tazaker home" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>
        <img
          src="/im-org/IAMO-LOGO-Emblem-white.png"
          alt="tazaker"
          style={{ width: 140, height: 45, objectFit: "contain", filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.45))", display: "block" }}
        />
      </Link>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Link to="/get-the-app" aria-label="Get the app" style={{
          display: "inline-flex", alignItems: "center", justifyContent: "center",
          width: 38, height: 38, borderRadius: "50%",
          color: "#f8e7de",
          background: "linear-gradient(180deg, rgba(255,255,255,0.1), rgba(229,212,204,0.05))",
          border: "1px solid rgba(229,212,204,0.3)",
          boxShadow: "0 6px 16px rgba(0,0,0,0.34), inset 0 0 0 1px rgba(255,255,255,0.08)",
        }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></svg>
        </Link>
        <Link to="/vendor/auth" style={{
          display: "inline-flex", alignItems: "center", justifyContent: "center",
          padding: "9px 14px", borderRadius: 999, textDecoration: "none",
          color: SOFT,
          background: "linear-gradient(165deg, #1e1514 0%, #0f0a0a 100%)",
          border: "1px solid rgba(255,255,255,0.16)",
          boxShadow: "0 6px 18px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.05)",
          fontFamily: BODY, fontSize: 12, fontWeight: 700,
        }}>
          Login
        </Link>
      </div>
    </header>
  );
}

// Mobile middle scene — image/mockup on top, text below, no fancy grid.
function MiddleSceneMobile({ scene, screenIndex, isRtl, isLight: isLightProp }: { scene: SceneData; screenIndex: number; isRtl: boolean; isLight?: boolean }) {
  const isLight = isLightProp ?? (screenIndex === 2);
  const fg = isLight ? DEEP : SOFT;
  const fgMuted = isLight ? "rgba(58,13,10,0.72)" : "rgba(229,212,204,0.78)";

  const { ref, inView, direction } = useInView<HTMLDivElement>(0.18);
  const isReverse = direction === "up";
  const delays = isReverse
    ? { visual: 0, cta: 100, p: 200, h2: 300 }
    : { h2: 0, p: 120, cta: 240, visual: 320 };
  const reveal = (delay: number) => ({
    opacity: inView ? 1 : 0,
    transform: inView ? "translateY(0)" : "translateY(20px)",
    transition: `opacity 680ms cubic-bezier(.22,1,.36,1) ${inView ? delay : 0}ms, transform 680ms cubic-bezier(.22,1,.36,1) ${inView ? delay : 0}ms`,
    willChange: "opacity, transform" as const,
  });

  return (
    <div ref={ref} style={{
      minHeight: "100vh",
      display: "flex", flexDirection: "column",
      alignItems: "center",
      gap: 28,
      padding: "80px 6vw",
      direction: isRtl ? "rtl" : "ltr",
      textAlign: isRtl ? "right" : "left",
    }}>
      {/* visual */}
      <div style={{ width: "100%", display: "flex", justifyContent: "center", ...reveal(delays.visual) }}>
        {screenIndex === 0 ? (
          <img
            src={SCENE2_PEOPLE_SRC}
            alt=""
            draggable={false}
            loading="lazy"
            decoding="async"
            style={{ width: "100%", maxWidth: 360, height: "auto", display: "block", objectFit: "contain", userSelect: "none", filter: "drop-shadow(0 18px 30px rgba(0,0,0,0.45))" }}
          />
        ) : screenIndex === 2 ? (
          <AnalyticsCharts small />
        ) : (
          // Scale the existing phone mockup down so it fits on a phone viewport
          // without rewriting its internal dimensions.
          <div style={{ transform: "scale(0.72)", transformOrigin: "center", margin: "-50px 0" }}>
            <PhoneMockup tilt={-6} screen={screenIndex} />
          </div>
        )}
      </div>

      {/* text */}
      <div style={{ width: "100%", maxWidth: 480 }}>
        <h2 style={{
          fontFamily: DISPLAY, fontWeight: 700,
          fontSize: "clamp(30px, 8vw, 44px)", lineHeight: 1.05,
          letterSpacing: "-0.02em",
          color: scene.h2Color || fg,
          margin: "0 0 14px",
          ...reveal(delays.h2),
        }}>
          {scene.titleColor ? <span style={{ color: scene.titleColor }}>{scene.title}</span> : scene.title}{" "}
          {scene.titleFade && <span style={{ color: scene.titleFadeColor || (isLight ? "rgba(58,13,10,0.28)" : "rgba(229,212,204,0.3)") }}>{scene.titleFade} </span>}
          {scene.titleAccent && <span style={{ color: scene.titleAccentColor || BRIGHT }}>{scene.titleAccent}</span>}
        </h2>
        <p style={{
          fontFamily: BODY, fontSize: 15, lineHeight: 1.6,
          color: scene.bodyColor || fgMuted,
          margin: "0 0 20px",
          ...reveal(delays.p),
        }}>
          {scene.body}
        </p>
        {scene.ctaPrimary && (
          <div style={{ display: "flex", ...reveal(delays.cta) }}>
            <Link to="/vendor/auth" style={{ display: "inline-flex", alignItems: "center", padding: "12px 22px", borderRadius: 999, background: BRIGHT, color: SOFT, textDecoration: "none", fontWeight: 600, fontSize: 13, fontFamily: BODY, boxShadow: "0 10px 28px rgba(224,74,47,0.35)" }}>
              {scene.ctaPrimary}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

// Mobile final scene — same content as NeonScene but with shrunken proportions
// and no cursor-tilt (no mouse on phones; touch already triggers the sparkles via CSS).
function NeonSceneMobile() {
  const { ref, inView, direction } = useInView<HTMLDivElement>(0.18);
  const isReverse = direction === "up";
  const delays = isReverse
    ? { button: 0, line: 120, h2: 240, logo: 380, topLine: 500 }
    : { topLine: 0, logo: 120, h2: 260, line: 400, button: 540 };
  const reveal = (delay: number, baseTransform = "") => ({
    opacity: inView ? 1 : 0,
    transform: inView ? `${baseTransform} translateY(0)`.trim() : `${baseTransform} translateY(20px)`.trim(),
    transition: `opacity 720ms cubic-bezier(.22,1,.36,1) ${inView ? delay : 0}ms, transform 720ms cubic-bezier(.22,1,.36,1) ${inView ? delay : 0}ms`,
    willChange: "opacity, transform" as const,
  });
  const cinematicReveal = (delay: number) => ({
    opacity: inView ? 1 : 0,
    transform: inView ? "translateY(0) scale(1)" : "translateY(18px) scale(0.94)",
    filter: inView ? "drop-shadow(0 4px 12px rgba(0,0,0,0.45)) blur(0px)" : "drop-shadow(0 4px 12px rgba(0,0,0,0.45)) blur(6px)",
    transition: `opacity 1200ms cubic-bezier(.22,1,.36,1) ${inView ? delay : 0}ms, transform 1200ms cubic-bezier(.22,1,.36,1) ${inView ? delay : 0}ms, filter 1200ms cubic-bezier(.22,1,.36,1) ${inView ? delay : 0}ms`,
    willChange: "opacity, transform, filter" as const,
  });
  return (
    <div ref={ref} style={{
      minHeight: "100vh",
      display: "flex", flexDirection: "column",
      alignItems: "center",
      padding: "80px 6vw 120px",
      gap: 16, position: "relative",
    }}>
      <div aria-hidden style={{
        width: 60, height: 2, borderRadius: 999, position: "relative", pointerEvents: "none",
        background: "linear-gradient(to right, transparent 0%, hsla(0,0%,100%,0.4) 18%, hsla(0,0%,100%,0.95) 42%, rgba(255,255,255,1) 50%, hsla(0,0%,100%,0.95) 58%, hsla(0,0%,100%,0.4) 82%, transparent 100%)",
        boxShadow: "0 0 2px rgba(255,255,255,0.35), 0 1px 3px hsla(355,100%,65%,0.32)",
        ...reveal(delays.topLine),
      }}>
        <span className="tz-line-sparkle" style={{ top: "100%", left: "30%", animationDelay: "0s" }} />
        <span className="tz-line-sparkle" style={{ top: "100%", left: "50%", animationDelay: "0.55s" }} />
        <span className="tz-line-sparkle" style={{ top: "100%", left: "70%", animationDelay: "1.15s" }} />
      </div>
      <div style={{ width: 220, height: 70, position: "relative" }}>
        <img
          src="/im-org/IAMO-LOGO-Emblem-white.png"
          alt="Tazaker"
          draggable={false}
          loading="lazy"
          decoding="async"
          style={{
            width: "100%", height: "100%", objectFit: "contain",
            display: "block", userSelect: "none",
            ...cinematicReveal(delays.logo),
          }}
        />
      </div>
      <Link to="/vendor/auth" aria-label="Become an organizer" style={{ display: "inline-block", lineHeight: 0, position: "relative", ...reveal(delays.button) }}>
        <img
          src="/im-org/becomeOrganizer.webp"
          alt="Become an organizer"
          draggable={false}
          loading="lazy"
          decoding="async"
          style={{ width: 150, height: "auto", display: "block", userSelect: "none", filter: "drop-shadow(0 10px 24px rgba(0,0,0,0.55))", position: "relative", zIndex: 1 }}
        />
        <span className="tz-cta-sparkle" style={{ top: "50%", left: "15%", animationDelay: "0s" }} />
        <span className="tz-cta-sparkle" style={{ top: "50%", left: "40%", animationDelay: "0.55s" }} />
        <span className="tz-cta-sparkle" style={{ top: "50%", left: "65%", animationDelay: "1.1s" }} />
        <span className="tz-cta-sparkle" style={{ top: "50%", left: "85%", animationDelay: "0.3s" }} />
      </Link>
      <h2 style={{
        fontFamily: "'MonumentExtended', system-ui, sans-serif",
        fontWeight: 800, fontSize: 11, lineHeight: 1.02, letterSpacing: "-0.02em",
        textAlign: "center", margin: 0,
        backgroundImage: "linear-gradient(to bottom, #FFF9E8, #E8D2C2)",
        WebkitBackgroundClip: "text", backgroundClip: "text",
        color: "transparent", WebkitTextFillColor: "transparent",
        textTransform: "uppercase",
        filter: "drop-shadow(0 1px 1px rgba(0,0,0,0.32)) drop-shadow(0 2px 4px rgba(0,0,0,0.26))",
        ...reveal(delays.h2),
      }}>
        The line's already forming.
      </h2>
      <div aria-hidden style={{
        width: 120, height: 2, borderRadius: 999, pointerEvents: "none",
        background: "linear-gradient(to right, transparent 0%, hsla(0,0%,100%,0.4) 18%, hsla(0,0%,100%,0.95) 42%, rgba(255,255,255,1) 50%, hsla(0,0%,100%,0.95) 58%, hsla(0,0%,100%,0.4) 82%, transparent 100%)",
        boxShadow: "0 0 2px rgba(255,255,255,0.35), 0 1px 3px hsla(355,100%,65%,0.32)",
        ...reveal(delays.line),
      }} />
    </div>
  );
}

function IAmOrganizerMobile() {
  const { dir, t } = useLanguage();
  const isRtl = dir === "rtl";
  const scenes = isRtl ? SCENES_AR : SCENES_EN;
  const scrollY = useScrollY();
  const { rot: dragRot, grabbing, onPointerDown: ticketGrab, grabPos } = useDraggableTicket();
  // See IAmOrganizerDesktop for the rationale — corner grabs pivot at the opposing
  // corner; edge grabs pivot at the grabbed edge so the opposing edge swings.
  const _absX = Math.abs(grabPos.x);
  const _absY = Math.abs(grabPos.y);
  const yEdge = _absY > _absX + 0.3 && _absY > 0.4;
  const xEdge = _absX > _absY + 0.3 && _absX > 0.4;
  const dragOriginX = yEdge ? 50 : xEdge ? ((grabPos.x + 1) / 2) * 100 : ((1 - grabPos.x) / 2) * 100;
  const dragOriginY = xEdge ? 50 : yEdge ? ((grabPos.y + 1) / 2) * 100 : ((1 - grabPos.y) / 2) * 100;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("iam-organizer-no-native-scrollbar");
    document.body.classList.add("iam-organizer-no-native-scrollbar");
    document.body.style.overflowX = "hidden";
    return () => {
      root.classList.remove("iam-organizer-no-native-scrollbar");
      document.body.classList.remove("iam-organizer-no-native-scrollbar");
      document.body.style.overflowX = "";
    };
  }, []);

  // Hero ticket flip: same easing curve as desktop, but driven by the hero
  // section's own scroll progress instead of a sticky section.
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const flipRaw = Math.min(1, Math.max(0, scrollY / (vh * 0.85)));
  const flipEased = 1 - Math.pow(1 - Math.min(1, flipRaw / 0.62), 3);
  const ticketRotate = 180 * flipEased;

  const docHeight = typeof document !== "undefined" ? document.documentElement.scrollHeight : 0;
  const maxScroll = Math.max(0, docHeight - vh);
  const nearTop = scrollY < 100;
  const nearBottom = maxScroll > 0 && scrollY >= maxScroll - 200;
  const footerVisible = nearTop || nearBottom;
  const contactVisible = maxScroll > 0 && scrollY >= maxScroll - 80;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;500;600;700;800&display=swap');
        html.iam-organizer-no-native-scrollbar,
        body.iam-organizer-no-native-scrollbar { scrollbar-width: none; -ms-overflow-style: none; }
        html.iam-organizer-no-native-scrollbar::-webkit-scrollbar,
        body.iam-organizer-no-native-scrollbar::-webkit-scrollbar { display: none; width: 0; height: 0; }
        .tz-cta-sparkle { position: absolute; width: 3px; height: 3px; border-radius: 50%; background: radial-gradient(circle, rgba(255,50,60,1) 0%, rgba(190,18,28,0.75) 52%, rgba(140,10,20,0) 100%); box-shadow: 0 0 6px rgba(220,30,40,0.7); pointer-events: none; z-index: 0; animation: tzCtaSparkleEmerge 2.4s ease-out infinite; }
        @keyframes tzCtaSparkleEmerge {
          0%   { opacity: 0;    transform: translateY(0)     scale(0.55); }
          25%  { opacity: 0;    transform: translateY(-14px) scale(0.7); }
          45%  { opacity: 0.9;  transform: translateY(-28px) scale(1); }
          70%  { opacity: 0.5;  transform: translateY(-44px) scale(0.85); }
          100% { opacity: 0;    transform: translateY(-60px) scale(0.45); }
        }
        .tz-line-sparkle { position: absolute; width: 3px; height: 3px; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(255,255,255,0.7) 50%, rgba(255,255,255,0) 100%); box-shadow: 0 0 6px rgba(255,255,255,0.65); pointer-events: none; animation: tzLineSparkleDrop 2.4s ease-out infinite; }
        @keyframes tzLineSparkleDrop {
          0%   { opacity: 0;    transform: translateY(0)    scale(0.55); }
          25%  { opacity: 0;    transform: translateY(8px)  scale(0.7); }
          45%  { opacity: 0.9;  transform: translateY(18px) scale(1); }
          70%  { opacity: 0.5;  transform: translateY(32px) scale(0.85); }
          100% { opacity: 0;    transform: translateY(48px) scale(0.45); }
        }
        @keyframes tzTicketBobMobile {
          0%,100% { transform: translateY(0px)   rotate(0.3deg); }
          50%     { transform: translateY(-10px) rotate(-0.3deg); }
        }
        @keyframes tzPieSpin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        @keyframes tzPieSpinReverse {
          from { transform: rotate(0deg); }
          to   { transform: rotate(-360deg); }
        }
      `}</style>

      <MobileTopBar isRtl={isRtl} />

      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      {/* No justify-content:center here — when the ticket + intro text together
          exceed the viewport on a short phone, center alignment overflows in
          BOTH directions and the top of the content gets clipped above the
          fold (looks like the section is empty under the topbar). Stack from
          the top instead; padding-top clears the absolute-positioned topbar. */}
      <section style={{
        minHeight: "100vh",
        position: "relative",
        backgroundImage: `url("${FIRST_SCENE_BG_SRC}")`,
        backgroundSize: "cover", backgroundPosition: "center",
        display: "flex", flexDirection: "column",
        alignItems: "center",
        padding: "110px 6vw 60px",
        gap: 28,
        direction: isRtl ? "rtl" : "ltr",
        textAlign: isRtl ? "right" : "left",
      }}>
        {/* film grain */}
        <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: 0.18, mixBlendMode: "overlay", zIndex: 1, backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.5 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>\")" }} />

        {/* ticket */}
        <div style={{ position: "relative", zIndex: 10, width: "min(72vw, 320px)", aspectRatio: "3 / 2", perspective: 1200 }}>
          <div
            onPointerDown={ticketGrab}
            style={{
              width: "100%", height: "100%", position: "relative",
              cursor: grabbing ? "grabbing" : "grab",
              touchAction: "none", userSelect: "none",
              animation: "tzTicketBobMobile 3.8s ease-in-out infinite",
            }}
          >
            {/* DRAG-tilt wrapper (outside flip) so its origin stays in screen-aligned
                coords — pivots from the corner opposing the grab. */}
            <div style={{
              width: "100%", height: "100%", position: "relative",
              transformStyle: "preserve-3d",
              transformOrigin: `${dragOriginX}% ${dragOriginY}%`,
              transform: `rotateY(${dragRot.y}deg) rotateX(${dragRot.x}deg)`,
              transition: "transform-origin 180ms ease",
            }}>
              {/* flip wrapper — keeps default centre origin */}
              <div style={{
                width: "100%", height: "100%", position: "relative",
                transformStyle: "preserve-3d",
                transform: `rotateY(${ticketRotate}deg) rotateX(${10 - flipEased * 7}deg) rotate(-6deg)`,
                transition: "transform 60ms linear",
              }}>
                <img
                  src={HERO_TICKET_SRC}
                  alt="Tazaker ticket"
                  draggable={false}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", display: "block", backfaceVisibility: "hidden", userSelect: "none", pointerEvents: "none" }}
                />
                <img
                  src={HERO_TICKET_SRC}
                  alt=""
                  aria-hidden
                  draggable={false}
                  loading="eager"
                  decoding="async"
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", display: "block", backfaceVisibility: "hidden", userSelect: "none", pointerEvents: "none", transform: "rotateY(180deg)" }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* intro text */}
        <div style={{ position: "relative", zIndex: 10, maxWidth: 480, width: "100%" }}>
          <h2 style={{
            fontFamily: DISPLAY, fontWeight: 700,
            fontSize: "clamp(28px, 7.5vw, 40px)", lineHeight: 1.05,
            letterSpacing: "-0.02em",
            color: "#F6F6D6",
            margin: "0 0 14px",
          }}>
            {isRtl ? "ابدأ بقوة." : <>Ignite Experiences.<br />Elevate Success.</>}
          </h2>
          <p style={{
            fontFamily: BODY, fontSize: 14, lineHeight: 1.6,
            color: "rgba(229,212,204,0.78)",
            margin: "0 0 20px",
          }}>
            {isRtl
              ? "أنشئ صفحتك، أطلق مبيعاتك، واجعل جمهورك يدخل التجربة من أول ثانية."
              : "Launch your event journey with effortless ticketing operations and unforgettable audience engagement."}
          </p>
          <Link to="/vendor/auth" style={{
            display: "inline-flex", alignItems: "center",
            padding: "12px 22px", borderRadius: 999,
            background: "linear-gradient(180deg, rgba(255,255,255,0.1), rgba(229,212,204,0.05))",
            color: "#f8e7de", textDecoration: "none",
            fontWeight: 600, fontSize: 13, fontFamily: BODY,
            border: "1px solid rgba(229,212,204,0.3)",
            boxShadow: "0 8px 20px rgba(0,0,0,0.34), inset 0 0 0 1px rgba(255,255,255,0.08)",
          }}>
            {isRtl ? "ابدأ البيع ←" : "Get Started"}
          </Link>
        </div>
      </section>

      {/* ── SCENE 2: Exposure ───────────────────────────────────────────── */}
      <section style={{
        position: "relative",
        backgroundImage: `url("${FIRST_SCENE_LOWER_BG_SRC}")`,
        backgroundSize: "cover", backgroundPosition: "center bottom",
      }}>
        <MiddleSceneMobile scene={scenes[1]} screenIndex={0} isRtl={isRtl} isLight={false} />
      </section>

      {/* ── SCENE 3: Capabilities ───────────────────────────────────────── */}
      <section style={{
        position: "relative",
        backgroundImage: `url("${THIRD_FOUR_SCENE_BG_SRC}")`,
        backgroundSize: "cover", backgroundPosition: "center bottom",
      }}>
        <MiddleSceneMobile scene={scenes[2]} screenIndex={1} isRtl={isRtl} isLight={false} />
      </section>

      {/* ── SCENE 4: Analytics ──────────────────────────────────────────── */}
      <section style={{
        position: "relative",
        backgroundImage: `url("${PRE_LAST_SCENE_BG_SRC}")`,
        backgroundSize: "cover", backgroundPosition: "center bottom",
      }}>
        <MiddleSceneMobile scene={scenes[3]} screenIndex={2} isRtl={isRtl} isLight={false} />
      </section>

      {/* ── FINAL SCENE ─────────────────────────────────────────────────── */}
      <section style={{
        backgroundImage: `url("${LAST_SCENE_BG_SRC}")`,
        backgroundSize: "cover", backgroundPosition: "center",
        position: "relative",
      }}>
        <NeonSceneMobile />
      </section>

      <OrganizerMiniFooter visible={footerVisible} isRtl={isRtl} t={t} />
      <ContactUsWidget visible={contactVisible} isRtl={isRtl} />
    </>
  );
}

// ── main page (viewport-switching default export) ────────────────────────────
export default function IAmOrganizer() {
  const isMobile = useIsMobile(900);
  return isMobile ? <IAmOrganizerMobile /> : <IAmOrganizerDesktop />;
}
