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

const HERO_TICKET_SRC = "/im-org/first-scene-ticket-finalV1.png";
const FIRST_SCENE_BG_SRC = "/im-org/IO-first-scene.png";
const FIRST_SCENE_LOWER_BG_SRC = "/im-org/iamo-scene2.png";
const LAST_SCENE_BG_SRC = "/im-org/last-scene.webp";

if (typeof document !== "undefined") {
  for (const [href, key, priority] of [
    [HERO_TICKET_SRC, "iamorganizer", "high"],
    [FIRST_SCENE_BG_SRC, "iamorganizer-first", "high"],
    [FIRST_SCENE_LOWER_BG_SRC, "iamorganizer-first-lower", "low"],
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

// Middle section CSS backgrounds: dark-red → warm-dark → near-cream
const MIDDLE_BG = [
  "linear-gradient(160deg, #1a0502 0%, #0d0303 60%, #080202 100%)",
  "linear-gradient(160deg, #2a0804 0%, #1a0502 50%, #0a0202 100%)",
  "linear-gradient(160deg, #f0e4dc 0%, #e8d4c8 50%, #ede0d8 100%)",
];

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
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", paddingTop: "clamp(20px, 4vh, 48px)", gap: "2.5cm" }}>
      <h2 style={{
        fontFamily: "'MonumentExtended', system-ui, sans-serif",
        fontWeight: 800,
        fontSize: "clamp(11px, 1.5vw, 22px)",
        lineHeight: 1.02,
        letterSpacing: "-0.02em",
        textAlign: "center",
        margin: 0,
        padding: "0 6vw",
        backgroundImage: "linear-gradient(to bottom, #FFF9E8, #E8D2C2)",
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
        WebkitTextFillColor: "transparent",
        textTransform: "uppercase" as const,
        filter: "drop-shadow(0 1px 1px rgba(0,0,0,0.32)) drop-shadow(0 2px 4px rgba(0,0,0,0.26))",
      }}>
        The line's already forming.
      </h2>
      <Link to="/vendor/auth" aria-label="Become an organizer" style={{ display: "inline-block", lineHeight: 0 }}>
        <img
          src="/im-org/becomeOrganizer.webp"
          alt="Become an organizer"
          draggable={false}
          loading="lazy"
          decoding="async"
          style={{ width: 280, height: "auto", display: "block", userSelect: "none", filter: "drop-shadow(0 14px 32px rgba(0,0,0,0.55))" }}
        />
      </Link>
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

const WAVEFORM_ICON = <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={BRIGHT} strokeWidth="2.2"><path d="M3 12h2l3-9 4 18 3-12 2 6h4" /></svg>;
const SEND_ICON    = <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={BRIGHT} strokeWidth="2.2"><path d="M3 11l18-8-8 18-2-8-8-2z" /></svg>;
const USER_ICON    = <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={BRIGHT} strokeWidth="2.2"><path d="M16 11a4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0" /></svg>;
const CHART_ICON   = <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={BRIGHT} strokeWidth="2.2"><path d="M3 3v18h18M7 14l4-4 4 4 5-7" /></svg>;

const SCENES_EN: SceneData[] = [
  { eyebrow: "For Organizers", eyebrowIcon: WAVEFORM_ICON, title: "Walk in.", titleFade: "The crowd is", titleAccent: "already yours.", body: "TAZAKER is the ticketing platform powering MENA's biggest nights — concerts, festivals, club residencies, private tables. Built for organizers who want to fill the room and own the moment.", ctaPrimary: "Start selling →", ctaGhost: "Watch the demo" },
  { eyebrow: "Exposure", eyebrowIcon: SEND_ICON, title: "Sell out.", titleFade: "Reach a wider audience", body: "Publish your event on our website and mobile app — instant exposure to hundreds of thousands of attendees across Beirut, Dubai, Riyadh, Cairo, Amman.", ctaGhost: "See how listings work" },
  { eyebrow: "CRM & Marketing", eyebrowIcon: USER_ICON, title: "Engage", titleFade: "with your", titleAccent: "audience.", body: "Keep your customers aware of your next events and create your party community. Reach them via SMS, WhatsApp and email — segmented by behaviour, geography, and lifetime value.", ctaGhost: "Marketing toolkit" },
  { eyebrow: "Analytics & Funds", eyebrowIcon: CHART_ICON, title: "Plan, manage", titleFade: "& sell your event", titleAccent: "in no time.", body: "Live revenue, attendee segmentation, entry tracking on a single dashboard. Daily payouts so cash flow lands while you're still selling — not weeks after the doors close.", ctaGhost: "More features" },
];

const SCENES_AR: SceneData[] = [
  { eyebrow: "للمنظّمين", eyebrowIcon: WAVEFORM_ICON, title: "ادخل.", titleFade: "الجمهور", titleAccent: "موجود بالفعل.", body: "تذاكر هي منصة التذاكر التي تُشغّل أكبر الليالي في منطقة الشرق الأوسط — حفلات موسيقية، مهرجانات، نوادٍ ليلية، وطاولات خاصة.", ctaPrimary: "ابدأ البيع ←", ctaGhost: "شاهد العرض التجريبي" },
  { eyebrow: "الوصول", eyebrowIcon: SEND_ICON, title: "بِع حتى النهاية.", titleFade: "وسّع نطاق وصولك", body: "انشر فعاليتك على موقعنا وتطبيقنا — وصول فوري لمئات الآلاف من الحضور في بيروت ودبي والرياض والقاهرة وعمّان.", ctaGhost: "كيف تعمل القوائم" },
  { eyebrow: "التسويق وإدارة العملاء", eyebrowIcon: USER_ICON, title: "تواصل", titleFade: "مع", titleAccent: "جمهورك.", body: "أبقِ عملاءك على اطلاع بفعالياتك القادمة. تواصل معهم عبر SMS وواتساب والبريد الإلكتروني — مقسّمين حسب السلوك والموقع والقيمة.", ctaGhost: "أدوات التسويق" },
  { eyebrow: "التحليلات والأرباح", eyebrowIcon: CHART_ICON, title: "خطّط وأدر", titleFade: "وبِع فعاليتك", titleAccent: "في وقت قياسي.", body: "إيرادات مباشرة، تقسيم الحضور، تتبّع الدخول على لوحة واحدة. تحويلات يومية حتى يصلك المال وأنت لا تزال تبيع.", ctaGhost: "المزيد من الميزات" },
];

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
      <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 12, letterSpacing: "0.08em", color: SOFT, whiteSpace: "nowrap" }}>TAZAKER</span>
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

// ── middle scene: visual LEFT, text RIGHT ─────────────────────────────────────
function MiddleScene({ scene, screenIndex, isRtl }: { scene: SceneData; screenIndex: number; isRtl: boolean }) {
  // last middle scene (index 2) sits on a light/cream background → dark text
  const isLight = screenIndex === 2;
  const fg = isLight ? DEEP : SOFT;
  const fgMuted = isLight ? "rgba(58,13,10,0.72)" : "rgba(229,212,204,0.78)";
  const pillBg = isLight ? "rgba(58,13,10,0.08)" : "rgba(245,237,231,0.08)";
  const pillBorder = isLight ? "rgba(58,13,10,0.22)" : "rgba(245,237,231,0.18)";
  const ghostBg = isLight ? "rgba(58,13,10,0.08)" : "rgba(245,237,231,0.08)";

  return (
    <div className="iam-middle-grid" style={{
      minHeight: "100vh",
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: "6vw",
      alignItems: "center",
      padding: "80px 8vw",
      direction: isRtl ? "rtl" : "ltr",
    }}>
      {/* LEFT: phone + laptop cluster */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center" }}>
        <LaptopMockup tilt={-4} screen={screenIndex} />
        <PhoneMockup tilt={-8} screen={screenIndex} />
      </div>

      {/* RIGHT: text */}
      <div style={{ maxWidth: 560 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: pillBg, border: `1px solid ${pillBorder}`, padding: "7px 14px", borderRadius: 999, fontSize: 11, letterSpacing: "0.15em", textTransform: "uppercase" as const, color: fg, fontWeight: 500, marginBottom: 24 }}>
          {scene.eyebrowIcon}
          {scene.eyebrow}
        </div>
        <h2 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "clamp(36px, 4.8vw, 78px)", lineHeight: 1.02, letterSpacing: "-0.02em", color: fg, margin: "0 0 20px" }}>
          {scene.title}{" "}
          {scene.titleFade && <span style={{ color: isLight ? "rgba(58,13,10,0.28)" : "rgba(229,212,204,0.3)" }}>{scene.titleFade} </span>}
          {scene.titleAccent && <span style={{ color: BRIGHT }}>{scene.titleAccent}</span>}
        </h2>
        <p style={{ fontFamily: BODY, fontSize: "clamp(14px, 1.1vw, 18px)", lineHeight: 1.6, color: fgMuted, maxWidth: 480, marginBottom: 28 }}>
          {scene.body}
        </p>
        <div style={{ display: "flex", gap: 12, justifyContent: isRtl ? "flex-end" : "flex-start", flexWrap: "wrap" }}>
          {scene.ctaPrimary && (
            <Link to="/vendor/auth" style={{ display: "inline-flex", alignItems: "center", padding: "14px 24px", borderRadius: 999, background: BRIGHT, color: SOFT, textDecoration: "none", fontWeight: 600, fontSize: 13, fontFamily: BODY, boxShadow: "0 12px 36px rgba(224,74,47,0.35)" }}>
              {scene.ctaPrimary}
            </Link>
          )}
          {scene.ctaGhost && (
            <button style={{ display: "inline-flex", alignItems: "center", padding: "14px 24px", borderRadius: 999, background: ghostBg, color: fg, border: `1px solid ${pillBorder}`, cursor: "pointer", fontWeight: 600, fontSize: 13, fontFamily: BODY }}>
              {scene.ctaGhost}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── progress rail ─────────────────────────────────────────────────────────────
function ProgressRail({ normalized, isRtl }: { normalized: number; isRtl: boolean }) {
  const tubeHeight = 360;
  const laneTop = 12; const laneBottom = 36;
  const laneHeight = tubeHeight - laneTop - laneBottom;
  const crowdStackHeight = 82; const crowdCapsuleHeight = crowdStackHeight + 14;
  const crowdTravel = Math.max(0, laneHeight - crowdCapsuleHeight);
  const eased = normalized * normalized * (3 - 2 * normalized);
  const crowdOffset = eased * crowdTravel;
  const lineInset = 6; const lineGap = 4;
  const topLineHeight = Math.max(0, crowdOffset - lineGap);
  const bottomLineTop = crowdOffset + crowdCapsuleHeight + lineGap;
  const bottomLineHeight = Math.max(0, laneHeight - lineInset - bottomLineTop);

  const personIcon = (id: number, dim = false) => (
    <svg key={id} viewBox="0 0 24 24" width="14" height="14" aria-hidden style={{ opacity: dim ? 0.52 : 0.88 }}>
      <circle cx="12" cy="6.5" r="3.2" fill={dim ? "rgba(229,212,204,0.6)" : SOFT} />
      <path d="M6.2 20c0-3.2 2.6-5.8 5.8-5.8s5.8 2.6 5.8 5.8" fill="none" stroke={dim ? "rgba(229,212,204,0.6)" : SOFT} strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );

  return (
    <div style={{ position: "fixed", [isRtl ? "left" : "right"]: 24, top: "50%", transform: "translateY(-50%)", zIndex: 50, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      <div style={{ width: 36, height: tubeHeight, borderRadius: 999, border: "1px solid rgba(229,212,204,0.24)", background: "linear-gradient(180deg, rgba(58,13,10,0.55), rgba(10,2,2,0.66))", boxShadow: "inset 0 0 0 1px rgba(229,212,204,0.08), 0 10px 24px rgba(0,0,0,0.35)", overflow: "hidden", position: "relative", pointerEvents: "none" }}>
        <div aria-hidden style={{ position: "absolute", left: "50%", bottom: 5, width: 24, height: 30, transform: "translateX(-50%)", borderRadius: "50%", background: "radial-gradient(ellipse 12px 18px at 50% 86%, rgba(255,253,240,0.72) 0%, rgba(255,225,168,0.42) 36%, rgba(255,182,104,0.25) 64%, rgba(255,142,88,0.1) 82%, transparent 100%)", filter: "blur(1px)", mixBlendMode: "screen", pointerEvents: "none", zIndex: 0 }} />
        <div style={{ position: "absolute", inset: `${laneTop}px 8px ${laneBottom}px`, borderRadius: "999px 999px 8px 8px", background: "linear-gradient(180deg, rgba(229,212,204,0.14), rgba(229,212,204,0.04))", border: "1px solid rgba(229,212,204,0.16)", borderBottom: "none", overflow: "hidden", WebkitMaskImage: "linear-gradient(180deg, #000 0%, #000 82%, rgba(0,0,0,0.62) 92%, transparent 100%)", maskImage: "linear-gradient(180deg, #000 0%, #000 82%, rgba(0,0,0,0.62) 92%, transparent 100%)" }}>
          <div style={{ position: "absolute", left: "50%", top: lineInset, width: 4, height: topLineHeight, transform: "translateX(-50%)", borderRadius: 999, background: "linear-gradient(180deg, rgba(229,212,204,0.22), rgba(229,212,204,0.06))" }} />
          <div style={{ position: "absolute", left: "50%", top: bottomLineTop, width: 4, height: bottomLineHeight, transform: "translateX(-50%)", borderRadius: 999, background: "linear-gradient(180deg, rgba(229,212,204,0.22), rgba(229,212,204,0.06))" }} />
          <div style={{ position: "absolute", left: "50%", top: 0, transform: `translate(-50%, ${crowdOffset}px)`, transition: "transform 520ms cubic-bezier(.22,1,.36,1)", width: 18, height: crowdCapsuleHeight, borderRadius: 999, border: "1px solid rgba(229,212,204,0.26)", background: "linear-gradient(180deg, rgba(229,212,204,0.2), rgba(229,212,204,0.08))", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.05)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}>
            {[0, 1, 2, 3, 4].map(p => personIcon(p, p > 2))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── main page ─────────────────────────────────────────────────────────────────
export default function IAmOrganizer() {
  const { dir, t } = useLanguage();
  const isRtl = dir === "rtl";
  const scenes = isRtl ? SCENES_AR : SCENES_EN;
  const scrollY = useScrollY();
  const cursorTilt = useCursorTilt(35, 28);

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
  const ticketRotate = flipEased < 1 ? 380 * flipEased : 360;

  // Progress rail: normalized 0→1 across the whole page (200+100+100+100+100 = 600vh)
  const totalScrollH = vh * 5; // last section end - first section start, rough
  const normalized = Math.min(1, scrollY / totalScrollH);

  // Footer visible while not at final scene
  const footerVisible = scrollY < vh * 5;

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
        @keyframes tzScrollPulse {
          0%, 100% { transform: scaleY(0.5); opacity: 0.3; }
          50% { transform: scaleY(1); opacity: 1; }
        }
        @keyframes tzTicketBob {
          0%,100% { transform: translateY(0px)   rotate(0.3deg); }
          50%     { transform: translateY(-18px)  rotate(-0.3deg); }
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
        {/* top edge feathered + slight overlap upward to kill any subpixel seam against the sticky above */}
        <div aria-hidden style={{
          position: "absolute", top: "calc(100vh - 2px)", left: 0, right: 0, height: "calc(100vh + 2px)",
          backgroundImage: `url("${FIRST_SCENE_LOWER_BG_SRC}")`,
          backgroundSize: "cover", backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          zIndex: 0, pointerEvents: "none",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0px, #000 48px)",
          maskImage: "linear-gradient(to bottom, transparent 0px, #000 48px)",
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
          WebkitMaskImage: "linear-gradient(to bottom, #000 0, #000 calc(100% - 48px), transparent 100%)",
          maskImage: "linear-gradient(to bottom, #000 0, #000 calc(100% - 48px), transparent 100%)",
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
              <h2 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "clamp(38px, 5.2vw, 84px)", lineHeight: 1.02, letterSpacing: "-0.02em", color: SOFT, margin: "0 0 20px" }}>
                {isRtl ? "ابدأ بقوة." : "Launch with impact."}
              </h2>
              <p style={{ fontFamily: BODY, fontSize: "clamp(14px, 1.1vw, 18px)", lineHeight: 1.62, color: "rgba(229,212,204,0.78)", maxWidth: 480, marginBottom: 28 }}>
                {isRtl
                  ? "أنشئ صفحتك، أطلق مبيعاتك، واجعل جمهورك يدخل التجربة من أول ثانية."
                  : "Build your event page, open ticket sales, and bring your crowd in from the first second."}
              </p>
              <Link to="/vendor/auth" style={{ display: "inline-flex", alignItems: "center", padding: "14px 24px", borderRadius: 999, background: "linear-gradient(180deg, rgba(255,255,255,0.1), rgba(229,212,204,0.05))", color: "#f8e7de", textDecoration: "none", fontWeight: 600, fontSize: 13, fontFamily: BODY, border: "1px solid rgba(229,212,204,0.3)", boxShadow: "0 10px 24px rgba(0,0,0,0.34), inset 0 0 0 1px rgba(255,255,255,0.08)" }}>
                {isRtl ? "ابدأ البيع ←" : "Start selling →"}
              </Link>
            </div>

            {/* RIGHT: ticket with flip */}
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", perspective: 1400 }}>
              <div style={{ width: "min(40vw, 620px)", aspectRatio: "3 / 2", position: "relative" }}>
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
                  {/* flip + cursor-tilt wrapper */}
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
                      style={{ width: "100%", height: "100%", objectFit: "contain", display: "block", backfaceVisibility: "hidden", userSelect: "none", pointerEvents: "none" }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* ── SCENES 1–3: middle sections ───────────────────────────────── */}
      {[1, 2, 3].map((i) => (
        <section key={i} style={{ background: MIDDLE_BG[i - 1], position: "relative" }}>
          <MiddleScene scene={scenes[i]} screenIndex={i - 1} isRtl={isRtl} />
        </section>
      ))}

      {/* ── FINAL SCENE ───────────────────────────────────────────────── */}
      <section style={{
        backgroundImage: `url("${LAST_SCENE_BG_SRC}")`,
        backgroundSize: "cover", backgroundPosition: "center",
        position: "relative",
      }}>
        <NeonScene />
      </section>

      {/* fixed UI chrome */}
      <ProgressRail normalized={normalized} isRtl={isRtl} />
      <OrganizerMiniFooter visible={footerVisible} isRtl={isRtl} t={t} />
    </>
  );
}
