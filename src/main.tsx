import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ensureOrganizerSession } from "@/services/api";
import "./index.css";

/**
 * No-login organizer dashboard: establish a session up-front (real backend
 * auto-login, or the demo token in demo builds). Components re-fetch when the
 * session-started event fires, so rendering does not wait for this.
 */
void ensureOrganizerSession();

/** Stop the browser from restoring scroll after refresh/back-forward cache. */
if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

function scrollToTop() {
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

scrollToTop();
window.addEventListener("load", scrollToTop, { once: true });
/* BFCache restore: land at top (same as refresh expectation for full reloads). */
window.addEventListener("pageshow", (e) => {
  if (e.persisted) scrollToTop();
});

const rootEl = document.getElementById("root")!;
createRoot(rootEl).render(<App />);
/* After React paints, beat any late layout restoring scroll (e.g. images). */
requestAnimationFrame(() => {
  scrollToTop();
  requestAnimationFrame(scrollToTop);
});
