import { useEffect, useRef, useState } from "react";
import { Link } from "@/components/RouterLink";
import { useLanguage } from "@/contexts/LanguageContext";

// ── brand tokens ──────────────────────────────────────────────────────────────
const RED = "#AA2C1F";
const BRIGHT = "#E04A2F";
const DEEP = "#3A0D0A";
const SOFT = "#E5D4CC";
const DISPLAY = "'Bricolage Grotesque', 'Inter', serif";
const BODY = "'Inter', sans-serif";

const SCENE_COUNT = 5;
const SCENE_VH = 1.4;

// scene background gradients (darkens + reddens as we dive deeper)
const SCENE_GRADIENTS = [
  "radial-gradient(ellipse at 50% 30%, #2a0a08 0%, #0a0202 70%, #000 100%)",
  "radial-gradient(ellipse at 30% 60%, #4a1410 0%, #2a0a08 50%, #0a0202 100%)",
  "radial-gradient(ellipse at 70% 40%, #6a1a14 0%, #3A0D0A 50%, #1a0604 100%)",
  "radial-gradient(ellipse at 50% 50%, #8a2418 0%, #4a1410 40%, #1a0604 100%)",
  "radial-gradient(ellipse at 50% 60%, #AA2C1F 0%, #6a1a14 35%, #1a0604 80%, #000 100%)",
];

// ── scroll hook ───────────────────────────────────────────────────────────────
function useSceneScroll() {
  const [s, setS] = useState({ idx: 0, prog: 0 });
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const raw = window.scrollY / (window.innerHeight * SCENE_VH);
      const idx = Math.min(SCENE_COUNT - 1, Math.floor(raw));
      const prog = Math.min(1, Math.max(0, raw - Math.floor(raw)));
      setS({ idx, prog });
    };
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); };
    tick();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", tick);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", tick);
      cancelAnimationFrame(raf);
    };
  }, []);
  return s;
}

// ── wheel snap: one scroll = one full scene step ─────────────────────────────
function useDiscreteSceneWheel() {
  const stepRef = useRef(0);
  const animatingRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const stepUnits = [0, 1, 2, 3, 4];
    const maxStep = stepUnits.length - 1;

    const getTargets = () => stepUnits.map((u) => u * window.innerHeight * SCENE_VH);

    const nearestStepFromScroll = () => {
      const y = window.scrollY;
      const targets = getTargets();
      let nearest = 0;
      let best = Number.POSITIVE_INFINITY;
      targets.forEach((t, i) => {
        const d = Math.abs(t - y);
        if (d < best) {
          best = d;
          nearest = i;
        }
      });
      return nearest;
    };

    const animateTo = (targetY: number, durationMs: number) => {
      const startY = window.scrollY;
      const dist = targetY - startY;
      const startTs = performance.now();
      // immediate visual response on wheel input (prevents perceived lag)
      window.scrollTo(0, startY + dist * 0.14);

      const tick = (ts: number) => {
        const p = Math.min(1, (ts - startTs) / durationMs);
        // fast-start easing so transition reacts instantly to the scroll
        const eased = 1 - Math.pow(1 - p, 4);
        window.scrollTo(0, startY + dist * eased);
        if (p < 1) {
          rafRef.current = requestAnimationFrame(tick);
          return;
        }
        animatingRef.current = false;
        rafRef.current = null;
      };

      rafRef.current = requestAnimationFrame(tick);
    };

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 8) return;
      e.preventDefault();
      if (animatingRef.current) return;

      stepRef.current = nearestStepFromScroll();
      const dir = e.deltaY > 0 ? 1 : -1;
      const nextStep = Math.max(0, Math.min(maxStep, stepRef.current + dir));
      if (nextStep === stepRef.current) return;

      stepRef.current = nextStep;
      animatingRef.current = true;

      const targets = getTargets();
      animateTo(targets[nextStep], 460);
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("wheel", onWheel);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);
}

// ── crowd SVG (inline, adapts to scene) ──────────────────────────────────────
function CrowdSVG({ zoom = 1, opacity = 0.6 }: { zoom?: number; opacity?: number }) {
  return (
    <svg
      viewBox="0 0 1920 1080"
      preserveAspectRatio="xMidYMid slice"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        opacity,
        transform: `scale(${zoom})`,
        transformOrigin: "50% 60%",
      }}
    >
      <defs>
        <radialGradient id="tzStage" cx="50%" cy="20%" r="60%">
          <stop offset="0%" stopColor="#FF6B3D" stopOpacity="1" />
          <stop offset="40%" stopColor={RED} stopOpacity="0.9" />
          <stop offset="100%" stopColor="#1a0604" stopOpacity="1" />
        </radialGradient>
        <linearGradient id="tzFloor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={DEEP} />
          <stop offset="100%" stopColor="#0a0202" />
        </linearGradient>
        <filter id="tzGlow"><feGaussianBlur stdDeviation="8" /></filter>
      </defs>
      <rect width="1920" height="1080" fill="url(#tzStage)" />
      <rect y="600" width="1920" height="480" fill="url(#tzFloor)" opacity="0.85" />
      <g filter="url(#tzGlow)" opacity="0.7">
        <circle cx="600" cy="180" r="40" fill="#FFD8A8" />
        <circle cx="960" cy="140" r="55" fill="#FFE3C0" />
        <circle cx="1320" cy="180" r="40" fill="#FFD8A8" />
      </g>
      {/* far crowd */}
      <g fill="#0a0202" opacity="0.55">
        {Array.from({ length: 23 }, (_, i) => <ellipse key={i} cx={100 + i * 80} cy={700} rx={35} ry={50} />)}
      </g>
      {/* mid crowd */}
      <g fill="#0a0202" opacity="0.78">
        {Array.from({ length: 16 }, (_, i) => <ellipse key={i} cx={60 + i * 120} cy={820} rx={55} ry={80} />)}
      </g>
      {/* near crowd + phones */}
      <g fill="#0a0202">
        {Array.from({ length: 11 }, (_, i) => <ellipse key={i} cx={100 + i * 180} cy={980} rx={80} ry={120} />)}
        {[92, 452, 812, 1172, 1532].map((x, i) => (
          <rect key={i} x={x} y={820} width={14} height={i % 2 ? 100 : 120} rx={6}
            transform={i % 2 ? `rotate(-15 ${x + 7} 880)` : undefined} />
        ))}
      </g>
      <rect width="1920" height="1080" fill="url(#tzStage)" opacity="0.12" />
    </svg>
  );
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
        <svg key={i} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={i === active ? SOFT : "rgba(229,212,204,0.35)"} strokeWidth="2" style={{ color: i === active ? SOFT : "rgba(229,212,204,0.35)" }}>{icon}</svg>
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
          <span style={{ fontSize: 8, padding: "2px 7px", borderRadius: 999, background: `rgba(224,74,47,0.18)`, color: BRIGHT, fontWeight: 600 }}>92% SOLD</span>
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
        <button style={{ marginTop: 12, width: "100%", padding: "10px 0", borderRadius: 999, background: BRIGHT, color: SOFT, border: "none", fontWeight: 700, fontSize: 10, cursor: "pointer", fontFamily: BODY }}>
          Buy Tickets →
        </button>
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
        <button style={{ width: "100%", padding: "9px 0", borderRadius: 999, background: "rgba(224,74,47,0.15)", color: BRIGHT, border: "1px solid rgba(224,74,47,0.3)", fontWeight: 600, fontSize: 10, cursor: "pointer", fontFamily: BODY }}>
          + New Campaign
        </button>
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

// ── phone mockup shell ────────────────────────────────────────────────────────
function PhoneMockup({ tilt = -8, screen = 0 }: { tilt?: number; screen?: number }) {
  const screens = [<FeedScreen key="feed" />, <EventDetailScreen key="ev" />, <CRMScreen key="crm" />, <DashboardScreen key="dash" />];
  return (
    <div style={{
      width: 218,
      height: 454,
      transform: `rotateZ(${tilt}deg)`,
      transition: "transform 0.8s cubic-bezier(.22,1,.36,1)",
      filter: "drop-shadow(0 40px 60px rgba(0,0,0,0.55)) drop-shadow(0 10px 20px rgba(170,44,31,0.3))",
    }}>
      <div style={{
        width: "100%",
        height: "100%",
        background: "#0a0202",
        borderRadius: 38,
        padding: 5,
        border: "1.5px solid rgba(229,212,204,0.15)",
        position: "relative",
        overflow: "hidden",
      }}>
        {/* side button */}
        <div style={{ position: "absolute", right: -2, top: 100, width: 3, height: 50, background: "rgba(229,212,204,0.2)", borderRadius: "0 2px 2px 0" }} />
        {/* notch */}
        <div style={{ position: "absolute", top: 12, left: "50%", transform: "translateX(-50%)", width: 70, height: 18, borderRadius: 999, background: "#000", zIndex: 10 }} />
        {/* screen */}
        <div style={{ width: "100%", height: "100%", borderRadius: 33, overflow: "hidden", position: "relative", background: "#0a0606" }}>
          {screens.map((s, i) => (
            <div key={i} style={{
              position: "absolute",
              inset: 0,
              opacity: i === screen ? 1 : 0,
              transform: i === screen ? "translateY(0)" : (i < screen ? "translateY(-14px)" : "translateY(14px)"),
              transition: "opacity 0.6s cubic-bezier(.22,1,.36,1), transform 0.6s cubic-bezier(.22,1,.36,1)",
              pointerEvents: i === screen ? "auto" : "none",
            }}>
              {s}
            </div>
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
        <div style={{ borderRadius: 10, padding: 9, background: "rgba(229,212,204,0.08)", border: "1px solid rgba(229,212,204,0.14)" }}>
          <div style={{ fontSize: 7, opacity: 0.6, marginBottom: 3 }}>Tickets sold</div>
          <div style={{ fontFamily: DISPLAY, fontSize: 18, fontWeight: 700 }}>1,240</div>
        </div>
        <div style={{ borderRadius: 10, padding: 9, background: "rgba(229,212,204,0.08)", border: "1px solid rgba(229,212,204,0.14)" }}>
          <div style={{ fontSize: 7, opacity: 0.6, marginBottom: 3 }}>Revenue</div>
          <div style={{ fontFamily: DISPLAY, fontSize: 18, fontWeight: 700 }}>$56K</div>
        </div>
      </div>
    </div>
  );
}

function LaptopScreenTickets() {
  return (
    <div style={{ width: "100%", height: "100%", background: "#100404", padding: 12, color: SOFT }}>
      <div style={{ fontSize: 8, opacity: 0.55, letterSpacing: "0.1em", marginBottom: 8 }}>TICKET TIERS</div>
      {[
        { n: "General Admission", p: "$45", s: "742 left" },
        { n: "VIP Standing", p: "$95", s: "130 left" },
        { n: "Table Access", p: "$180", s: "44 left" },
      ].map((r) => (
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
        {[
          { n: "SMS Blast", s: "12,400", o: "68%" },
          { n: "WhatsApp Drop", s: "8,200", o: "84%" },
          { n: "Email Sequence", s: "22,000", o: "41%" },
        ].map((r) => (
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
    <div style={{ width: 270, height: 184, transform: `rotateZ(${tilt}deg)`, transition: "transform 0.8s cubic-bezier(.22,1,.36,1)", filter: "drop-shadow(0 24px 34px rgba(0,0,0,0.52)) drop-shadow(0 8px 16px rgba(170,44,31,0.24))" }}>
      <div style={{ width: "100%", height: 160, borderRadius: 12, background: "#100606", border: "1.5px solid rgba(229,212,204,0.18)", padding: 6, overflow: "hidden" }}>
        <div style={{ width: "100%", height: "100%", borderRadius: 8, overflow: "hidden", position: "relative", background: "#0a0404" }}>
          {screens.map((s, i) => (
            <div key={i} style={{ position: "absolute", inset: 0, opacity: i === screen ? 1 : 0, transform: i === screen ? "translateY(0)" : (i < screen ? "translateY(-10px)" : "translateY(10px)"), transition: "opacity 0.6s cubic-bezier(.22,1,.36,1), transform 0.6s cubic-bezier(.22,1,.36,1)" }}>
              {s}
            </div>
          ))}
        </div>
      </div>
      <div style={{ margin: "0 auto", width: "84%", height: 16, borderRadius: "0 0 14px 14px", background: "linear-gradient(180deg, rgba(229,212,204,0.34), rgba(134,114,104,0.25))", border: "1px solid rgba(229,212,204,0.22)", borderTop: "none" }} />
    </div>
  );
}

// ── neon final scene ──────────────────────────────────────────────────────────
function NeonScene({ active }: { active: boolean }) {
  const WALKERS = [0, -1.1, -2.2, -3.3, -4.4, -5.5, -6.6, -7.7];
  return (
    <div style={{
      position: "absolute",
      inset: 0,
      overflow: "hidden",
      opacity: active ? 1 : 0,
      transition: "opacity 0.8s ease",
      zIndex: 20,
      pointerEvents: active ? "auto" : "none",
    }}>
      {/* dark wall */}
      <div style={{
        position: "absolute",
        inset: 0,
        background: "radial-gradient(ellipse 60% 50% at 50% 40%, rgba(255,80,160,0.18) 0%, transparent 60%), radial-gradient(ellipse 80% 60% at 50% 80%, rgba(170,44,31,0.15) 0%, transparent 70%), linear-gradient(180deg, #050102 0%, #0a0202 60%, #1a0604 100%)",
      }} />

      {/* neon door */}
      <div style={{
        position: "absolute",
        left: "50%",
        top: "18%",
        transform: "translateX(-50%)",
        width: "clamp(200px, 16vw, 300px)",
        height: "clamp(340px, 34vw, 490px)",
        zIndex: 4,
      }}>
        {/* halo behind door */}
        <div style={{
          position: "absolute",
          inset: "-40% -50% -10% -50%",
          background: "radial-gradient(ellipse at 50% 60%, rgba(255,45,138,0.35) 0%, rgba(255,80,160,0.15) 30%, transparent 65%)",
          filter: "blur(8px)",
          zIndex: -1,
        }} />
        {/* marquee sign */}
        <div style={{
          position: "absolute",
          top: -30,
          left: "50%",
          transform: "translateX(-50%)",
          background: "#0a0202",
          border: "2px solid #ff2d8a",
          borderRadius: 6,
          padding: "5px 18px",
          color: "#ff2d8a",
          fontFamily: DISPLAY,
          fontWeight: 700,
          fontSize: "clamp(10px, 0.9vw, 14px)",
          letterSpacing: "0.3em",
          boxShadow: "0 0 14px #ff2d8a, 0 0 32px rgba(255,45,138,0.6), inset 0 0 8px rgba(255,45,138,0.4)",
          textShadow: "0 0 8px #ff2d8a",
          whiteSpace: "nowrap",
          animation: "tzNeonFlicker 4s ease-in-out infinite",
        }}>
          TAZAKER · TONIGHT
        </div>
        {/* frame arch */}
        <div style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50% 50% 0 0 / 18% 18% 0 0",
          background: "#000",
          boxShadow: "inset 0 0 0 3px #ff2d8a, inset 0 0 18px rgba(255,45,138,0.7), 0 0 30px rgba(255,45,138,0.45), 0 0 80px rgba(255,45,138,0.35), 0 0 140px rgba(255,80,160,0.3)",
          animation: "tzNeonFlicker 4s ease-in-out infinite",
        }} />
        {/* hot glow inside */}
        <div style={{
          position: "absolute",
          inset: "8% 14% 0 14%",
          borderRadius: "50% 50% 0 0 / 22% 22% 0 0",
          background: "radial-gradient(ellipse at 50% 100%, #fff 0%, #FFD8A8 12%, #ff8a4f 28%, #ff2d8a 55%, transparent 80%)",
          filter: "blur(2px)",
          animation: "tzGlowPulse 3.2s ease-in-out infinite",
        }} />
        {/* horizontal bar lines */}
        <div style={{
          position: "absolute",
          inset: "12% 22% 8% 22%",
          background: "repeating-linear-gradient(180deg, transparent 0, transparent 22px, rgba(255,45,138,0.35) 23px, transparent 28px)",
          mixBlendMode: "screen",
          pointerEvents: "none",
        }} />
      </div>

      {/* floor with perspective grid */}
      <div style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        height: "50%",
        zIndex: 2,
        background: "linear-gradient(180deg, transparent 0%, rgba(255,45,138,0.08) 40%, rgba(170,44,31,0.18) 100%), linear-gradient(180deg, #0a0202 0%, #1a0604 100%)",
      }}>
        <div style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(180deg, transparent 0%, transparent 30%, rgba(255,45,138,0.12) 100%), repeating-linear-gradient(180deg, transparent 0, transparent 60px, rgba(255,200,220,0.05) 61px, transparent 64px)",
          transform: "perspective(600px) rotateX(72deg)",
          transformOrigin: "top center",
          opacity: 0.5,
        }} />
        {/* reflected glow */}
        <div style={{
          position: "absolute",
          bottom: 0,
          left: "50%",
          transform: "translateX(-50%)",
          width: "60%",
          height: "80%",
          background: "radial-gradient(ellipse at 50% 0%, rgba(255,45,138,0.4) 0%, transparent 60%)",
          filter: "blur(12px)",
          pointerEvents: "none",
        }} />
      </div>

      {/* velvet ropes */}
      {([-180, 180] as const).map((offset, side) => (
        <div key={side} style={{
          position: "absolute",
          bottom: 0,
          left: "50%",
          marginLeft: offset,
          width: 1,
          height: "60%",
          background: "linear-gradient(180deg, transparent 0%, rgba(255,45,138,0.5) 50%, rgba(255,200,220,0.3) 100%)",
          zIndex: 3,
          transform: `skewX(${side > 0 ? -8 : 8}deg)`,
          boxShadow: "0 0 6px rgba(255,45,138,0.4)",
        }} />
      ))}

      {/* walkers */}
      <div style={{ position: "absolute", inset: 0, zIndex: 5, pointerEvents: "none" }}>
        {WALKERS.map((delay, i) => (
          <div key={i} style={{
            position: "absolute",
            left: "50%",
            bottom: 0,
            width: 60,
            height: 170,
            marginLeft: -30,
            background: "#000",
            clipPath: "path('M 30 0 Q 22 0 22 12 Q 22 22 30 26 Q 38 22 38 14 Q 38 0 30 0 Z M 10 30 Q 10 26 16 26 L 44 26 Q 50 26 50 30 L 50 100 L 42 100 L 42 170 L 35 170 L 35 100 L 25 100 L 25 170 L 18 170 L 18 100 L 10 100 Z')",
            transformOrigin: "bottom center",
            animation: `tzWalkUp 9s linear ${delay}s infinite`,
            filter: "drop-shadow(0 0 8px rgba(255,45,138,0.4))",
          }} />
        ))}
      </div>

      {/* headline overlay */}
      <div style={{ position: "absolute", top: "6%", left: 0, right: 0, textAlign: "center", zIndex: 10, padding: "0 6vw", pointerEvents: "none" }}>
        <div style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          background: "rgba(245,237,231,0.08)",
          backdropFilter: "blur(10px)",
          border: "1px solid rgba(255,45,138,0.35)",
          padding: "7px 14px",
          borderRadius: 999,
          fontSize: 11,
          letterSpacing: "0.15em",
          textTransform: "uppercase" as const,
          color: SOFT,
          fontWeight: 500,
          marginBottom: 16,
        }}>
          <span style={{
            width: 7,
            height: 7,
            borderRadius: "50%",
            background: "#ff2d8a",
            boxShadow: "0 0 8px #ff2d8a",
            animation: "tzPulseRing 1.6s infinite",
          }} />
          Doors open
        </div>
        <h2 style={{
          fontFamily: DISPLAY,
          fontWeight: 700,
          fontSize: "clamp(32px, 4.2vw, 66px)",
          color: SOFT,
          lineHeight: 1,
          letterSpacing: "-0.025em",
          maxWidth: "18ch",
          margin: "0 auto 12px",
        }}>
          The line's{" "}
          <span style={{ color: "#ff2d8a", textShadow: "0 0 18px rgba(255,45,138,0.5)" }}>already forming.</span>
        </h2>
        <p style={{
          fontSize: "clamp(13px, 1vw, 16px)",
          color: "rgba(229,212,204,0.75)",
          maxWidth: 460,
          margin: "0 auto 20px",
          lineHeight: 1.55,
        }}>
          From the queue outside to the last call at close — TAZAKER powers every step of the night. Be the organizer they came to see.
        </p>
        <Link
          to="/vendor/auth"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 12,
            padding: "14px 28px",
            borderRadius: 999,
            background: SOFT,
            color: DEEP,
            textDecoration: "none",
            fontWeight: 700,
            fontSize: 13,
            letterSpacing: "0.02em",
            pointerEvents: "auto",
            boxShadow: "0 0 30px rgba(255,45,138,0.25)",
            fontFamily: BODY,
          }}
        >
          Become an organizer →
        </Link>
      </div>
    </div>
  );
}

// ── scene data ────────────────────────────────────────────────────────────────
interface SceneData {
  eyebrow: string;
  eyebrowIcon: JSX.Element;
  title: string;
  titleFade?: string;
  titleAccent?: string;
  body: string;
  ctaPrimary?: string;
  ctaGhost?: string;
}

const WAVEFORM_ICON = (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={BRIGHT} strokeWidth="2.2">
    <path d="M3 12h2l3-9 4 18 3-12 2 6h4" />
  </svg>
);
const SEND_ICON = (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={BRIGHT} strokeWidth="2.2">
    <path d="M3 11l18-8-8 18-2-8-8-2z" />
  </svg>
);
const USER_ICON = (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={BRIGHT} strokeWidth="2.2">
    <path d="M16 11a4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0" />
  </svg>
);
const CHART_ICON = (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={BRIGHT} strokeWidth="2.2">
    <path d="M3 3v18h18M7 14l4-4 4 4 5-7" />
  </svg>
);

const SCENES_EN: SceneData[] = [
  {
    eyebrow: "For Organizers",
    eyebrowIcon: WAVEFORM_ICON,
    title: "Walk in.",
    titleFade: "The crowd is",
    titleAccent: "already yours.",
    body: "TAZAKER is the ticketing platform powering MENA's biggest nights — concerts, festivals, club residencies, private tables. Built for organizers who want to fill the room and own the moment.",
    ctaPrimary: "Start selling →",
    ctaGhost: "Watch the demo",
  },
  {
    eyebrow: "Exposure",
    eyebrowIcon: SEND_ICON,
    title: "Sell out.",
    titleFade: "Reach a wider audience",
    body: "Publish your event on our website and mobile app — instant exposure to hundreds of thousands of attendees across Beirut, Dubai, Riyadh, Cairo, Amman.",
    ctaGhost: "See how listings work",
  },
  {
    eyebrow: "CRM & Marketing",
    eyebrowIcon: USER_ICON,
    title: "Engage",
    titleFade: "with your",
    titleAccent: "audience.",
    body: "Keep your customers aware of your next events and create your party community. Reach them via SMS, WhatsApp and email — segmented by behaviour, geography, and lifetime value.",
    ctaGhost: "Marketing toolkit",
  },
  {
    eyebrow: "Analytics & Funds",
    eyebrowIcon: CHART_ICON,
    title: "Plan, manage",
    titleFade: "& sell your event",
    titleAccent: "in no time.",
    body: "Live revenue, attendee segmentation, entry tracking on a single dashboard. Daily payouts so cash flow lands while you're still selling — not weeks after the doors close.",
    ctaGhost: "More features",
  },
];

const SCENES_AR: SceneData[] = [
  {
    eyebrow: "للمنظّمين",
    eyebrowIcon: WAVEFORM_ICON,
    title: "ادخل.",
    titleFade: "الجمهور",
    titleAccent: "موجود بالفعل.",
    body: "تذاكر هي منصة التذاكر التي تُشغّل أكبر الليالي في منطقة الشرق الأوسط — حفلات موسيقية، مهرجانات، نوادٍ ليلية، وطاولات خاصة.",
    ctaPrimary: "ابدأ البيع ←",
    ctaGhost: "شاهد العرض التجريبي",
  },
  {
    eyebrow: "الوصول",
    eyebrowIcon: SEND_ICON,
    title: "بِع حتى النهاية.",
    titleFade: "وسّع نطاق وصولك",
    body: "انشر فعاليتك على موقعنا وتطبيقنا — وصول فوري لمئات الآلاف من الحضور في بيروت ودبي والرياض والقاهرة وعمّان.",
    ctaGhost: "كيف تعمل القوائم",
  },
  {
    eyebrow: "التسويق وإدارة العملاء",
    eyebrowIcon: USER_ICON,
    title: "تواصل",
    titleFade: "مع",
    titleAccent: "جمهورك.",
    body: "أبقِ عملاءك على اطلاع بفعالياتك القادمة. تواصل معهم عبر SMS وواتساب والبريد الإلكتروني — مقسّمين حسب السلوك والموقع والقيمة.",
    ctaGhost: "أدوات التسويق",
  },
  {
    eyebrow: "التحليلات والأرباح",
    eyebrowIcon: CHART_ICON,
    title: "خطّط وأدر",
    titleFade: "وبِع فعاليتك",
    titleAccent: "في وقت قياسي.",
    body: "إيرادات مباشرة، تقسيم الحضور، تتبّع الدخول على لوحة واحدة. تحويلات يومية حتى يصلك المال وأنت لا تزال تبيع.",
    ctaGhost: "المزيد من الميزات",
  },
];

// ── compact footer strip (IAmOrganizer only) ─────────────────────────────────
function OrganizerMiniFooter({ visible, isRtl, t }: { visible: boolean; isRtl: boolean; t: (k: string) => string }) {
  return (
    <div style={{
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      padding: "12px clamp(16px, 3vw, 32px)",
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 14,
      background: "linear-gradient(to top, rgba(10,2,2,0.94), rgba(10,2,2,0.55) 65%, transparent)",
      zIndex: 35,
      pointerEvents: "auto",
      opacity: visible ? 1 : 0,
      transition: "opacity 0.5s ease",
      direction: isRtl ? "rtl" : "ltr",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
<span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 12, letterSpacing: "0.08em", color: SOFT, whiteSpace: "nowrap" }}>
          TAZAKER
        </span>
      </div>

      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        flexWrap: "wrap",
        justifyContent: isRtl ? "flex-start" : "flex-end",
      }}>
        <Link
          to="/privacy"
          style={{ color: "rgba(229,212,204,0.78)", textDecoration: "none", fontSize: 10, letterSpacing: "0.06em", textTransform: "uppercase" }}
        >
          {t("footer.privacyPolicy")}
        </Link>
        <Link
          to="/cookies"
          style={{ color: "rgba(229,212,204,0.78)", textDecoration: "none", fontSize: 10, letterSpacing: "0.06em", textTransform: "uppercase" }}
        >
          {t("footer.cookiesPolicy")}
        </Link>
        <span style={{ color: "rgba(229,212,204,0.5)", fontSize: 10 }}>©{new Date().getFullYear()}</span>
      </div>
    </div>
  );
}

// ── first scene: intro + 3D ticket transition ────────────────────────────────
function IntroTicketScene({ sceneIdx, prog, isRtl }: { sceneIdx: number; prog: number; isRtl: boolean }) {
  const active = sceneIdx === 0;
  const leave = active ? prog : sceneIdx > 0 ? 1 : 0;
  const flipRaw = Math.min(1, leave / 0.62);
  const flipProgress = 1 - Math.pow(1 - flipRaw, 3);
  const cutRaw = Math.max(0, (leave - 0.62) / 0.38);
  const cutProgress = cutRaw * cutRaw * (3 - 2 * cutRaw);
  const ticketRotate = flipProgress < 1 ? 380 * flipProgress : 360;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 33,
        pointerEvents: active ? "auto" : "none",
        // keep first-story handoff as scroll movement (no fade-out transition)
        opacity: sceneIdx === 0 ? 1 : 0,
      }}
    >
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "6vw",
          alignItems: "center",
          padding: "0 8vw",
          transform: `translateY(${-leave * 68}px)`,
          transition: "transform 120ms linear",
          direction: isRtl ? "rtl" : "ltr",
        }}
      >
        <div style={{ maxWidth: 560, textAlign: isRtl ? "right" : "left" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: "rgba(245,237,231,0.08)",
              border: "1px solid rgba(245,237,231,0.18)",
              padding: "7px 14px",
              borderRadius: 999,
              fontSize: 11,
              letterSpacing: "0.15em",
              textTransform: "uppercase",
              color: SOFT,
              fontWeight: 500,
              marginBottom: 24,
            }}
          >
            {isRtl ? "للمنظّمين" : "For Organizers"}
          </div>
          <h2
            style={{
              fontFamily: DISPLAY,
              fontWeight: 700,
              fontSize: "clamp(38px, 5.2vw, 84px)",
              lineHeight: 1.02,
              letterSpacing: "-0.02em",
              color: SOFT,
              margin: "0 0 20px",
            }}
          >
            {isRtl ? "ابدأ بقوة." : "Launch with impact."}
          </h2>
          <p
            style={{
              fontFamily: BODY,
              fontSize: "clamp(14px, 1.1vw, 18px)",
              lineHeight: 1.62,
              color: "rgba(229,212,204,0.78)",
              maxWidth: 480,
              marginBottom: 28,
            }}
          >
            {isRtl
              ? "أنشئ صفحتك، أطلق مبيعاتك، واجعل جمهورك يدخل التجربة من أول ثانية."
              : "Build your event page, open ticket sales, and bring your crowd in from the first second."}
          </p>
          <Link
            to="/vendor/auth"
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "14px 24px",
              borderRadius: 999,
              background: BRIGHT,
              color: SOFT,
              textDecoration: "none",
              fontWeight: 600,
              fontSize: 13,
              fontFamily: BODY,
              boxShadow: "0 12px 36px rgba(224,74,47,0.35)",
            }}
          >
            {isRtl ? "ابدأ البيع ←" : "Start selling →"}
          </Link>
        </div>

        <div style={{ position: "relative", display: "flex", justifyContent: "center", alignItems: "center", perspective: 1400 }}>
          <div style={{ width: "min(36vw, 560px)", aspectRatio: "16 / 9", position: "relative", filter: "drop-shadow(0 34px 44px rgba(0,0,0,0.52))" }}>
            {/* back ticket (stacked, peeking out) */}
            <div
              style={{
                position: "absolute",
                inset: "11% 1% -7% -5%",
                borderRadius: 5,
                background: "linear-gradient(136deg, #E5D2AE 0%, #D2BB91 60%, #B8A076 100%)",
                boxShadow: "inset 0 0 0 3px #E5D2AE, inset 0 0 0 4px #4A2614, inset 0 0 0 6px #E5D2AE, inset 0 0 0 7px rgba(74,38,20,0.4), inset 0 -10px 28px rgba(58,30,15,0.18)",
                transform: "rotate(-7deg) translateZ(-24px)",
                transformStyle: "preserve-3d",
                overflow: "hidden",
              }}
            >
              {/* perforated tear line */}
              <div style={{ position: "absolute", top: "9%", bottom: "9%", left: "70%", borderLeft: "1.5px dashed rgba(74,38,20,0.5)" }} />
              {/* faded TICKETS text */}
              <div style={{ position: "absolute", left: "7%", top: "32%", fontFamily: DISPLAY, fontWeight: 900, fontSize: "clamp(28px, 4vw, 56px)", letterSpacing: "-0.02em", lineHeight: 0.95, color: "rgba(74,38,20,0.32)" }}>
                TICKETS
              </div>
              {/* serial corner */}
              <div style={{ position: "absolute", right: "8%", top: "10%", fontFamily: "monospace", fontSize: "clamp(7px, 0.6vw, 10px)", color: "rgba(74,38,20,0.5)", letterSpacing: "0.1em" }}>
                N° 00270
              </div>
            </div>

            {/* front ticket (animated) */}
            <div
              style={{
                width: "100%",
                height: "100%",
                position: "relative",
                transformStyle: "preserve-3d",
                transform: `rotateY(${ticketRotate}deg) rotateX(${10 - flipProgress * 7}deg) rotate(-6deg)`,
                transition: "transform 120ms linear",
              }}
            >
              {/* FRONT FACE — vintage train ticket */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 5,
                  background: "linear-gradient(135deg, #F4E7CC 0%, #ECDAB7 50%, #E0C99E 100%)",
                  boxShadow: "inset 0 0 0 3px #F4E7CC, inset 0 0 0 4px #3D1F0F, inset 0 0 0 6px #F4E7CC, inset 0 0 0 7px rgba(61,31,15,0.55), inset 0 -10px 30px rgba(60,30,15,0.16), 0 1px 2px rgba(0,0,0,0.3)",
                  overflow: "hidden",
                  backfaceVisibility: "hidden",
                }}
              >
                {/* paper texture / aged blotches */}
                <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(circle at 22% 28%, rgba(74,38,20,0.06), transparent 45%), radial-gradient(circle at 78% 72%, rgba(120,60,30,0.07), transparent 50%), radial-gradient(circle at 50% 90%, rgba(74,38,20,0.04), transparent 40%)", pointerEvents: "none" }} />

                {/* corner brackets */}
                {[
                  { top: "5%", left: "3%", borders: { borderTop: "1.5px solid #3D1F0F", borderLeft: "1.5px solid #3D1F0F" } },
                  { top: "5%", right: "3%", borders: { borderTop: "1.5px solid #3D1F0F", borderRight: "1.5px solid #3D1F0F" } },
                  { bottom: "5%", left: "3%", borders: { borderBottom: "1.5px solid #3D1F0F", borderLeft: "1.5px solid #3D1F0F" } },
                  { bottom: "5%", right: "3%", borders: { borderBottom: "1.5px solid #3D1F0F", borderRight: "1.5px solid #3D1F0F" } },
                ].map((c, i) => (
                  <div key={`corner-${i}`} style={{ position: "absolute", width: 14, height: 14, ...c.borders, top: c.top, bottom: c.bottom, left: c.left, right: c.right }} />
                ))}

                {/* MAIN section (left ~68%) */}
                <div style={{ position: "absolute", left: "6%", top: "9%", right: "34%", bottom: "9%", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                  {/* top row */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "clamp(7px, 0.65vw, 10px)", letterSpacing: "0.28em", color: "#9A2A1D" }}>
                      ★ TAZAKER · RAILWAY CO ★
                    </div>
                    <div style={{ fontFamily: "monospace", fontSize: "clamp(7px, 0.6vw, 10px)", color: "#3D1F0F", letterSpacing: "0.1em", fontWeight: 700 }}>
                      N° 00271
                    </div>
                  </div>

                  {/* hairline rule */}
                  <div style={{ height: 1, background: "linear-gradient(90deg, transparent, #3D1F0F 8%, #3D1F0F 92%, transparent)", marginTop: 4, marginBottom: 4 }} />

                  {/* main block */}
                  <div style={{ marginTop: -4 }}>
                    <div style={{ fontFamily: DISPLAY, fontWeight: 900, fontSize: "clamp(34px, 4.8vw, 74px)", letterSpacing: "-0.025em", lineHeight: 0.92, color: "#3D1F0F" }}>
                      TICKET
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6 }}>
                      <div style={{ flex: 1, height: 2, background: "#9A2A1D" }} />
                      <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#9A2A1D" }} />
                      <div style={{ flex: 1, height: 2, background: "#9A2A1D" }} />
                    </div>
                    <div style={{ fontFamily: BODY, fontWeight: 700, fontSize: "clamp(11px, 0.95vw, 15px)", letterSpacing: "0.08em", color: "#3D1F0F", marginTop: 7 }}>
                      LOREM IPSUM EVENT
                    </div>
                    <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: "clamp(8px, 0.72vw, 11px)", letterSpacing: "0.06em", textTransform: "uppercase", color: "#6B3A1F", marginTop: 3 }}>
                      27/09/22 · GATE A · ADMIT ONE
                    </div>
                  </div>

                  {/* bottom row */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                    <div style={{ fontFamily: "monospace", fontSize: "clamp(7px, 0.6vw, 10px)", color: "#6B3A1F", letterSpacing: "0.12em", fontWeight: 700 }}>
                      T-2792-LOREM
                    </div>
                    <div style={{ display: "flex", gap: 4 }}>
                      {[0, 1, 2].map((i) => (
                        <div key={i} style={{ width: 9, height: 9, borderRadius: "50%", border: "1.5px solid #9A2A1D", background: i === 0 ? "#9A2A1D" : "transparent" }} />
                      ))}
                    </div>
                  </div>
                </div>

                {/* perforated tear line */}
                <div style={{ position: "absolute", top: "5%", bottom: "5%", left: "67%", borderLeft: "1.8px dashed #8B5A3C", opacity: 0.85 }} />
                {/* perforation end-circles (paper holes) */}
                <div style={{ position: "absolute", left: "calc(67% - 5px)", top: -5, width: 10, height: 10, borderRadius: "50%", background: "#0a0202" }} />
                <div style={{ position: "absolute", left: "calc(67% - 5px)", bottom: -5, width: 10, height: 10, borderRadius: "50%", background: "#0a0202" }} />

                {/* STUB section (right ~30%) */}
                <div style={{ position: "absolute", left: "70%", right: "6%", top: "9%", bottom: "9%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: "clamp(8px, 0.7vw, 11px)", letterSpacing: "0.28em", color: "#9A2A1D", textAlign: "center" }}>
                    STUB
                  </div>
                  <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: "clamp(11px, 0.95vw, 14px)", letterSpacing: "0.1em", color: "#3D1F0F", writingMode: "vertical-rl", textOrientation: "mixed" }}>
                    LOREM IPSUM
                  </div>
                  <div style={{ background: "#9A2A1D", color: "#F4E7CC", fontFamily: BODY, fontWeight: 700, fontSize: "clamp(8px, 0.7vw, 11px)", padding: "3px 10px", letterSpacing: "0.1em", borderRadius: 1, boxShadow: "0 1px 0 rgba(0,0,0,0.3)", border: "1px solid #6B1A11" }}>
                    27.09.22
                  </div>
                </div>
              </div>

              {/* BACK FACE — sepia reverse with wordmark */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 5,
                  background: "linear-gradient(140deg, #5A2D17 0%, #3D1F0F 100%)",
                  boxShadow: "inset 0 0 0 3px #5A2D17, inset 0 0 0 4px #2A1208, inset 0 0 0 6px #5A2D17, inset 0 0 0 7px rgba(42,18,8,0.6), inset 0 0 30px rgba(0,0,0,0.4)",
                  transform: "rotateY(180deg)",
                  backfaceVisibility: "hidden",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                }}
              >
                {/* repeating diagonal pattern */}
                <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(45deg, transparent 0 8px, rgba(244,231,204,0.04) 8px 9px)", pointerEvents: "none" }} />
                <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: "clamp(26px, 3.6vw, 54px)", letterSpacing: "0.18em", color: "rgba(244,231,204,0.92)", textShadow: "0 1px 0 rgba(0,0,0,0.5)" }}>
                  TAZAKER
                </div>
                <div style={{ position: "absolute", bottom: "10%", left: 0, right: 0, textAlign: "center", fontFamily: DISPLAY, fontWeight: 600, fontSize: "clamp(7px, 0.6vw, 10px)", letterSpacing: "0.3em", color: "rgba(244,231,204,0.55)" }}>
                  ★ RAILWAY CO ★
                </div>
              </div>

              {/* CUT CORNER — conductor's punch */}
              <div
                style={{
                  position: "absolute",
                  right: "-1.8%",
                  top: "-2%",
                  width: "26%",
                  height: "32%",
                  borderRadius: "0 5px 0 0",
                  background: "linear-gradient(135deg, #F4E7CC 0%, #E5D2AE 100%)",
                  boxShadow: "inset 0 0 0 3px #F4E7CC, inset 0 0 0 4px #3D1F0F, 0 4px 10px rgba(0,0,0,0.35)",
                  clipPath: "polygon(0 0, 100% 0, 100% 100%, 38% 100%, 0 62%)",
                  transform: `translate(${cutProgress * 140}px, ${-cutProgress * 96}px) rotate(${cutProgress * 28}deg)`,
                  opacity: 1 - cutProgress * 0.94,
                  transition: "transform 120ms linear, opacity 120ms linear",
                  overflow: "hidden",
                }}
              >
                {/* tiny stub fragment text */}
                <div style={{ position: "absolute", top: "18%", right: "16%", fontFamily: DISPLAY, fontWeight: 800, fontSize: "clamp(7px, 0.6vw, 10px)", letterSpacing: "0.2em", color: "#9A2A1D" }}>
                  STUB
                </div>
                <div style={{ position: "absolute", top: "44%", right: "20%", fontFamily: "monospace", fontSize: "clamp(6px, 0.55vw, 9px)", color: "#6B3A1F", fontWeight: 700, letterSpacing: "0.1em" }}>
                  N° 00271
                </div>
                {/* punch hole */}
                <div style={{ position: "absolute", top: "32%", right: "44%", width: 8, height: 8, borderRadius: "50%", background: "#0a0202", boxShadow: "inset 0 1px 2px rgba(0,0,0,0.6)" }} />
              </div>

              {/* outer highlight border */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 5,
                  border: "1px solid rgba(255,235,200,0.12)",
                  transform: "translateZ(7px)",
                  pointerEvents: "none",
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── progress rail ─────────────────────────────────────────────────────────────
function ProgressRail({ sceneIdx, sceneProg, isRtl }: { sceneIdx: number; sceneProg: number; isRtl: boolean }) {
  const normalized = Math.max(0, Math.min(1, (sceneIdx + sceneProg) / (SCENE_COUNT - 1)));
  const tubeHeight = 360;
  const laneTop = 12;
  const laneBottom = 36;
  const laneHeight = tubeHeight - laneTop - laneBottom;
  const crowdStackHeight = 82;
  const crowdCapsuleHeight = crowdStackHeight + 14;
  const crowdTravel = Math.max(0, laneHeight - crowdCapsuleHeight);
  // Ease movement to feel weighted and intentional instead of linear.
  const eased = normalized * normalized * (3 - 2 * normalized);
  const crowdOffset = eased * crowdTravel;
  const lineInset = 6;
  const lineGap = 4;
  const topLineHeight = Math.max(0, crowdOffset - lineGap);
  const bottomLineTop = crowdOffset + crowdCapsuleHeight + lineGap;
  const bottomLineHeight = Math.max(0, laneHeight - lineInset - bottomLineTop);

  const personIcon = (id: number, dim = false) => (
    <svg
      key={id}
      viewBox="0 0 24 24"
      width="14"
      height="14"
      aria-hidden
      style={{ opacity: dim ? 0.52 : 0.88 }}
    >
      <circle cx="12" cy="6.5" r="3.2" fill={dim ? "rgba(229,212,204,0.6)" : SOFT} />
      <path d="M6.2 20c0-3.2 2.6-5.8 5.8-5.8s5.8 2.6 5.8 5.8" fill="none" stroke={dim ? "rgba(229,212,204,0.6)" : SOFT} strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );

  return (
    <div style={{
      position: "fixed",
      [isRtl ? "left" : "right"]: 24,
      top: "50%",
      transform: "translateY(-50%)",
      zIndex: 50,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 10,
    }}>
      <div
        style={{
          width: 36,
          height: tubeHeight,
          borderRadius: 999,
          border: "1px solid rgba(229,212,204,0.24)",
          background: "linear-gradient(180deg, rgba(58,13,10,0.55), rgba(10,2,2,0.66))",
          boxShadow: "inset 0 0 0 1px rgba(229,212,204,0.08), 0 10px 24px rgba(0,0,0,0.35)",
          overflow: "hidden",
          position: "relative",
          pointerEvents: "none",
        }}
      >
        <div
          aria-hidden
          style={{
            position: "absolute",
            left: "50%",
            bottom: 5,
            width: 24,
            height: 30,
            transform: "translateX(-50%)",
            borderRadius: "50%",
            background: "radial-gradient(ellipse 12px 18px at 50% 86%, rgba(255,253,240,0.72) 0%, rgba(255,225,168,0.42) 36%, rgba(255,182,104,0.25) 64%, rgba(255,142,88,0.1) 82%, transparent 100%)",
            filter: "blur(1px)",
            mixBlendMode: "screen",
            pointerEvents: "none",
            zIndex: 0,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: `${laneTop}px 8px ${laneBottom}px`,
            borderRadius: "999px 999px 8px 8px",
            background: "linear-gradient(180deg, rgba(229,212,204,0.14), rgba(229,212,204,0.04))",
            border: "1px solid rgba(229,212,204,0.16)",
            borderBottom: "none",
            overflow: "hidden",
            WebkitMaskImage: "linear-gradient(180deg, #000 0%, #000 82%, rgba(0,0,0,0.62) 92%, transparent 100%)",
            maskImage: "linear-gradient(180deg, #000 0%, #000 82%, rgba(0,0,0,0.62) 92%, transparent 100%)",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: lineInset,
              width: 4,
              height: topLineHeight,
              transform: "translateX(-50%)",
              borderRadius: 999,
              background: "linear-gradient(180deg, rgba(229,212,204,0.22), rgba(229,212,204,0.06))",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: bottomLineTop,
              width: 4,
              height: bottomLineHeight,
              transform: "translateX(-50%)",
              borderRadius: 999,
              background: "linear-gradient(180deg, rgba(229,212,204,0.22), rgba(229,212,204,0.06))",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: 0,
              transform: `translate(-50%, ${crowdOffset}px)`,
              transition: "transform 520ms cubic-bezier(.22,1,.36,1)",
              width: 18,
              height: crowdCapsuleHeight,
              borderRadius: 999,
              border: "1px solid rgba(229,212,204,0.26)",
              background: "linear-gradient(180deg, rgba(229,212,204,0.2), rgba(229,212,204,0.08))",
              boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.05)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            {[0, 1, 2, 3, 4].map((p) => personIcon(p, p > 2))}
          </div>
        </div>
      </div>

    </div>
  );
}

// ── scroll hint ───────────────────────────────────────────────────────────────
function ScrollHint({ visible, isRtl }: { visible: boolean; isRtl: boolean }) {
  return (
    <div style={{
      position: "absolute",
      bottom: 28,
      left: "50%",
      transform: `translateX(-50%) translateY(${visible ? 0 : 24}px)`,
      opacity: visible ? 1 : 0,
      transition: "all 320ms ease",
      zIndex: 40,
      color: "rgba(229,212,204,0.7)",
      fontFamily: "'JetBrains Mono', ui-monospace, monospace",
      fontSize: 10,
      letterSpacing: "0.22em",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 10,
      pointerEvents: "none",
      textTransform: "uppercase" as const,
    }}>
      <span>{isRtl ? "مرّر للدخول" : "Scroll to enter"}</span>
      <div style={{
        width: 1,
        height: 34,
        background: "linear-gradient(180deg, rgba(229,212,204,0.7), transparent)",
        animation: "tzScrollPulse 1.6s ease-in-out infinite",
      }} />
    </div>
  );
}

// ── scene text overlay ────────────────────────────────────────────────────────
function SceneText({ scene, sceneIdx, i, prog, isRtl }: { scene: SceneData; sceneIdx: number; i: number; prog: number; isRtl: boolean }) {
  const isCurrentScene = i === sceneIdx;
  const visible = isCurrentScene && i > 0 && prog < 0.82;
  const align = isRtl ? "right" : "left";

  return (
    <div style={{
      position: "absolute",
      inset: 0,
      display: "flex",
      alignItems: "center",
      pointerEvents: "none",
      zIndex: 30,
    }}>
      <div style={{
        width: "100%",
        padding: "0 8vw",
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "6vw",
        alignItems: "center",
      }}>
        {/* text column */}
        <div style={{
          maxWidth: 560,
          opacity: visible ? 1 : 0,
          transform: `translateY(${visible ? -prog * 28 : 32}px)`,
          transition: "opacity 0.7s cubic-bezier(.22,1,.36,1), transform 0.7s cubic-bezier(.22,1,.36,1)",
          textAlign: align as "left" | "right",
          order: isRtl ? 1 : 0,
        }}>
          {/* eyebrow */}
          <div style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            background: "rgba(245,237,231,0.08)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
            border: "1px solid rgba(245,237,231,0.18)",
            padding: "7px 14px",
            borderRadius: 999,
            fontSize: 11,
            letterSpacing: "0.15em",
            textTransform: "uppercase" as const,
            color: SOFT,
            fontWeight: 500,
            marginBottom: 24,
          }}>
            {scene.eyebrowIcon}
            {scene.eyebrow}
          </div>

          {/* headline */}
          <h2 style={{
            fontFamily: DISPLAY,
            fontWeight: 700,
            fontSize: "clamp(36px, 4.8vw, 78px)",
            lineHeight: 1.02,
            letterSpacing: "-0.02em",
            color: SOFT,
            margin: "0 0 20px",
          }}>
            {scene.title}{" "}
            {scene.titleFade && <span style={{ color: "rgba(229,212,204,0.3)" }}>{scene.titleFade} </span>}
            {scene.titleAccent && <span style={{ color: BRIGHT }}>{scene.titleAccent}</span>}
          </h2>

          {/* body */}
          <p style={{
            fontFamily: BODY,
            fontSize: "clamp(14px, 1.1vw, 18px)",
            lineHeight: 1.6,
            color: "rgba(229,212,204,0.78)",
            maxWidth: 480,
            marginBottom: 28,
          }}>
            {scene.body}
          </p>

          {/* CTAs */}
          <div style={{ display: "flex", gap: 12, pointerEvents: "auto", justifyContent: isRtl ? "flex-end" : "flex-start" }}>
            {scene.ctaPrimary && (
              <Link
                to="/vendor/auth"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "14px 24px",
                  borderRadius: 999,
                  background: BRIGHT,
                  color: SOFT,
                  textDecoration: "none",
                  fontWeight: 600,
                  fontSize: 13,
                  fontFamily: BODY,
                  boxShadow: `0 12px 36px rgba(224,74,47,0.35)`,
                }}
              >
                {scene.ctaPrimary}
              </Link>
            )}
            {scene.ctaGhost && (
              <button
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "14px 24px",
                  borderRadius: 999,
                  background: "rgba(245,237,231,0.08)",
                  color: SOFT,
                  border: "1px solid rgba(245,237,231,0.18)",
                  backdropFilter: "blur(10px)",
                  cursor: "pointer",
                  fontWeight: 600,
                  fontSize: 13,
                  fontFamily: BODY,
                }}
              >
                {scene.ctaGhost}
              </button>
            )}
          </div>
        </div>

        {/* phone slot (phone is positioned absolutely over the stage, this is just a spacer) */}
        <div style={{ order: isRtl ? 0 : 1 }} />
      </div>
    </div>
  );
}

function OrganizerTopBar({ isRtl }: { isRtl: boolean }) {
  return (
    <header
      style={{
        position: "fixed",
        top: 16,
        left: 0,
        right: 0,
        zIndex: 90,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none",
        direction: isRtl ? "rtl" : "ltr",
      }}
    >
      <div
        style={{
          width: "min(980px, calc(100% - 40px))",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          pointerEvents: "auto",
        }}
      >
        <Link
          to="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            textDecoration: "none",
          }}
          aria-label="Tazaker home"
        >
          <img
            src="/media/brand/footer-emblem/tazaker_logo-creamy_cutout.png"
            alt="tazaker"
            style={{ width: 126, height: 38, objectFit: "contain", filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.45))" }}
          />
        </Link>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Link
            to="/help"
            style={{
              position: "relative",
              display: "inline-flex",
              alignItems: "center",
              color: "rgba(229,212,204,0.9)",
              textDecoration: "none",
              fontFamily: BODY,
              fontSize: 14,
              fontWeight: 500,
              letterSpacing: "0.02em",
            }}
            className="tz-help-link"
          >
            <span className="tz-help-text">Help</span>
            <span className="tz-help-sparkle" style={{ left: -6, top: -5, animationDelay: "0s" }} />
            <span className="tz-help-sparkle" style={{ right: -7, top: 2, animationDelay: "0.8s" }} />
            <span className="tz-help-sparkle" style={{ left: "48%", bottom: -8, animationDelay: "1.45s" }} />
          </Link>

          <Link
            to="/get-the-app"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "11px 18px",
              borderRadius: 999,
              textDecoration: "none",
              color: "#f8e7de",
              background: "linear-gradient(180deg, rgba(255,255,255,0.1), rgba(229,212,204,0.05))",
              border: "1px solid rgba(229,212,204,0.3)",
              boxShadow: "0 10px 24px rgba(0,0,0,0.34), inset 0 0 0 1px rgba(255,255,255,0.08)",
              fontFamily: BODY,
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 3v12" />
              <path d="m7 10 5 5 5-5" />
              <path d="M5 21h14" />
            </svg>
            Get the App
          </Link>

          <Link
            to="/vendor/auth"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "11px 20px",
              borderRadius: 999,
              textDecoration: "none",
              color: SOFT,
              background: "linear-gradient(165deg, #1e1514 0%, #0f0a0a 100%)",
              border: "1px solid rgba(255,255,255,0.16)",
              boxShadow: "0 12px 30px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.05)",
              fontFamily: BODY,
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            Login as organizer
          </Link>
        </div>
      </div>
    </header>
  );
}

// ── main page ─────────────────────────────────────────────────────────────────
export default function IAmOrganizer() {
  const { dir, t } = useLanguage();
  const isRtl = dir === "rtl";
  const scenes = isRtl ? SCENES_AR : SCENES_EN;
  useDiscreteSceneWheel();
  const { idx, prog } = useSceneScroll();

  useEffect(() => {
    const prev = document.body.style.background;
    const root = document.documentElement;
    root.classList.add("iam-organizer-no-native-scrollbar");
    document.body.classList.add("iam-organizer-no-native-scrollbar");
    document.body.style.background = "#050102";
    document.body.style.overflowX = "hidden";
    return () => {
      root.classList.remove("iam-organizer-no-native-scrollbar");
      document.body.classList.remove("iam-organizer-no-native-scrollbar");
      document.body.style.background = prev;
      document.body.style.overflowX = "";
    };
  }, []);

  // derived values for each bg layer
  const getBgVals = (i: number) => {
    if (i === idx) {
      const zoom = 1 + prog * 0.35;
      const veil = prog < 0.55 ? 0 : (prog - 0.55) / 0.45;
      return { opacity: 1, zoom, veil };
    }
    if (i === idx + 1) {
      const opacity = prog > 0.85 ? (prog - 0.85) / 0.15 : 0;
      return { opacity, zoom: 1, veil: 0 };
    }
    return { opacity: 0, zoom: 1, veil: 0 };
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;500;600;700;800&display=swap');
        html.iam-organizer-no-native-scrollbar,
        body.iam-organizer-no-native-scrollbar {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        html.iam-organizer-no-native-scrollbar::-webkit-scrollbar,
        body.iam-organizer-no-native-scrollbar::-webkit-scrollbar {
          display: none;
          width: 0;
          height: 0;
        }
        @keyframes tzHelpGlow {
          0%, 100% { color: rgba(229,212,204,0.9); text-shadow: 0 0 0 rgba(255,255,255,0); }
          50% { color: rgba(255,245,239,0.98); text-shadow: 0 0 8px rgba(255,255,255,0.55), 0 0 16px rgba(255,206,170,0.26); }
        }
        @keyframes tzHelpSparkleFloat {
          0% { opacity: 0; transform: translateY(5px) scale(0.55); }
          18% { opacity: 0.9; transform: translateY(0) scale(1); }
          64% { opacity: 0.45; transform: translateY(-6px) scale(0.82); }
          100% { opacity: 0; transform: translateY(-10px) scale(0.45); }
        }
        .tz-help-link .tz-help-text {
          animation: tzHelpGlow 2.6s ease-in-out infinite;
        }
        .tz-help-link .tz-help-sparkle {
          position: absolute;
          width: 3px;
          height: 3px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,208,171,0.7) 54%, rgba(255,208,171,0) 100%);
          box-shadow: 0 0 6px rgba(255,255,255,0.5);
          pointer-events: none;
          animation: tzHelpSparkleFloat 2.3s ease-out infinite;
        }
        @keyframes tzNeonFlicker {
          0%, 92%, 100% { opacity: 1; }
          93% { opacity: 0.6; }
          94% { opacity: 1; }
          95% { opacity: 0.8; }
          96% { opacity: 1; }
        }
        @keyframes tzGlowPulse {
          0%, 100% { opacity: 1; transform: scaleY(1); }
          50% { opacity: 0.85; transform: scaleY(1.04); }
        }
        @keyframes tzPulseRing {
          0% { box-shadow: 0 0 0 0 rgba(255,45,138,0.6), 0 0 8px #ff2d8a; }
          70% { box-shadow: 0 0 0 10px rgba(255,45,138,0), 0 0 8px #ff2d8a; }
          100% { box-shadow: 0 0 0 0 rgba(255,45,138,0), 0 0 8px #ff2d8a; }
        }
        @keyframes tzWalkUp {
          0%   { bottom: -8%; transform: scale(1.4); opacity: 0; }
          8%   { opacity: 1; }
          50%  { bottom: 38%; transform: scale(0.55); opacity: 1; }
          88%  { bottom: 56%; transform: scale(0.18); opacity: 0.85; }
          100% { bottom: 58%; transform: scale(0.12); opacity: 0; }
        }
        @keyframes tzScrollPulse {
          0%, 100% { transform: scaleY(0.5); opacity: 0.3; }
          50% { transform: scaleY(1); opacity: 1; }
        }
      `}</style>

      <OrganizerTopBar isRtl={isRtl} />

      {/* fixed stage */}
      <div style={{ position: "fixed", inset: 0, zIndex: 1, background: "#050102", overflow: "hidden" }}>

        {/* bg layers */}
        {Array.from({ length: SCENE_COUNT }, (_, i) => {
          const { opacity, zoom, veil } = getBgVals(i);
          return (
            <div key={i} style={{ position: "absolute", inset: 0, opacity, transition: "opacity 0.5s ease" }}>
              {/* zooming inner */}
              <div style={{
                position: "absolute",
                inset: "-10%",
                background: SCENE_GRADIENTS[i],
                transform: `scale(${zoom})`,
                transformOrigin: "50% 60%",
              }}>
                {i < 4 && <CrowdSVG zoom={1} opacity={0.5 + i * 0.12} />}
              </div>
              {/* ambient lights */}
              <div style={{ position: "absolute", width: 600, height: 600, borderRadius: "50%", top: -200, left: -100, background: BRIGHT, filter: "blur(80px)", opacity: 0.5, mixBlendMode: "screen", pointerEvents: "none" }} />
              <div style={{ position: "absolute", width: 600, height: 600, borderRadius: "50%", bottom: -200, right: -100, background: "#FF8A4F", filter: "blur(80px)", opacity: 0.35, mixBlendMode: "screen", pointerEvents: "none" }} />
              {/* veil */}
              <div style={{
                position: "absolute",
                inset: 0,
                background: "radial-gradient(ellipse at center, rgba(10,2,2,0) 0%, rgba(10,2,2,0.85) 70%, rgba(0,0,0,1) 100%)",
                opacity: veil,
                pointerEvents: "none",
              }} />
            </div>
          );
        })}

        {/* film grain */}
        <div style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          opacity: 0.18,
          mixBlendMode: "overlay",
          backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.5 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>\")",
          zIndex: 50,
        }} aria-hidden />

        {/* laptop + phone mockups — right column cluster, hidden on scene 4 */}
        <div style={{
          position: "absolute",
          right: "11vw",
          top: "50%",
          transform: "translateY(-50%)",
          zIndex: 25,
          pointerEvents: "none",
          opacity: idx > 0 && idx < 4 ? 1 : 0,
          transition: "opacity 0.6s ease, transform 0.8s cubic-bezier(.22,1,.36,1)",
          ...(idx >= 4 ? { transform: "translateY(-50%) scale(1.4)" } : {}),
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <LaptopMockup tilt={-4 + idx * 0.35} screen={Math.min(Math.max(idx - 1, 0), 3)} />
            <PhoneMockup tilt={-8 + idx * 0.5} screen={Math.min(Math.max(idx - 1, 0), 3)} />
          </div>
        </div>

        <IntroTicketScene sceneIdx={idx} prog={prog} isRtl={isRtl} />

        {/* scene text overlays (scenes 0–3) */}
        {scenes.map((scene, i) => (
          <SceneText key={i} scene={scene} sceneIdx={idx} i={i} prog={prog} isRtl={isRtl} />
        ))}

        {/* neon venue entrance (scene 4) */}
        <NeonScene active={idx >= 4} />

        {/* compact footer strip */}
        <OrganizerMiniFooter visible={idx >= 0 && idx <= 3} isRtl={isRtl} t={t} />

        {/* scroll hint */}
        <ScrollHint visible={idx === 0 && prog < 0.04} isRtl={isRtl} />
      </div>

      {/* progress rail */}
      <ProgressRail sceneIdx={idx} sceneProg={prog} isRtl={isRtl} />

      {/* scroll spacer — drives animation */}
      <div style={{ height: `${SCENE_COUNT * SCENE_VH * 100}vh`, pointerEvents: "none" }} />
    </>
  );
}
