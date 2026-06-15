import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { installHideLinkStatus } from "./lib/hideLinkStatus";

// Hide the native hover URL preview (bottom-left link status bar).
installHideLinkStatus();

// Gated panel: no auto-login here. A session is created only when the user signs
// in at the organizer auth page; the auth guard handles redirects.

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
