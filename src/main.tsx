import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// On every load/refresh, scroll to top of the page
function scrollToTop() {
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}
scrollToTop();
window.addEventListener("load", scrollToTop, { once: true });
window.addEventListener("pageshow", scrollToTop);

// Force zoom reset on load/refresh (mobile): clear viewport then set locked scale, then re-allow zoom after delay
const viewport = document.getElementById("viewport-meta") ?? document.querySelector('meta[name="viewport"]');
const lockedViewport = "width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, viewport-fit=cover";
const allowZoomViewport = "width=device-width, initial-scale=1.0, viewport-fit=cover";

function forceZoomReset() {
  if (!viewport) return;
  viewport.setAttribute("content", "");
  // Force reflow so browser applies the clear before we set again
  void document.documentElement.offsetHeight;
  viewport.setAttribute("content", lockedViewport);
}

function allowZoomAgain() {
  if (viewport) viewport.setAttribute("content", allowZoomViewport);
}

if (viewport) {
  forceZoomReset();
  window.addEventListener("load", () => {
    forceZoomReset();
    setTimeout(allowZoomAgain, 600);
  }, { once: true });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted || document.visibilityState === "visible") {
      forceZoomReset();
      setTimeout(allowZoomAgain, 600);
    }
  });
}

createRoot(document.getElementById("root")!).render(<App />);
