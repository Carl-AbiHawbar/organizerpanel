/**
 * Hide the browser's native link-target preview (the URL that pops up in the
 * bottom-left corner when hovering a link). That status bar is browser chrome:
 * it cannot be hidden with CSS, and `window.status` is dead in modern browsers.
 *
 * The only reliable trick is to remove the `href` attribute while the pointer
 * is merely hovering (no preview without an href), then put it back the instant
 * the user presses a mouse button or focuses the link via keyboard — so normal
 * clicks, middle/ctrl-click "open in new tab", right-click menus, and keyboard
 * navigation all keep working. React Router's <Link> navigates from its `to`
 * prop, so left-clicks work even in the brief window where href is absent.
 */

const HREF_STASH = "data-hls-href";

let stripped: HTMLAnchorElement | null = null;
let prevInlineCursor = "";

function restore(): void {
  if (!stripped) return;
  const href = stripped.getAttribute(HREF_STASH);
  if (href !== null) {
    stripped.setAttribute("href", href);
    stripped.removeAttribute(HREF_STASH);
  }
  stripped.style.cursor = prevInlineCursor;
  stripped = null;
}

function strip(anchor: HTMLAnchorElement): void {
  if (anchor === stripped) return;
  restore();
  const href = anchor.getAttribute("href");
  if (href === null) return;
  // Keep the pointer cursor: an <a> without href reverts to the text cursor.
  prevInlineCursor = anchor.style.cursor;
  anchor.style.cursor = "pointer";
  anchor.setAttribute(HREF_STASH, href);
  anchor.removeAttribute("href");
  stripped = anchor;
}

let installed = false;

export function installHideLinkStatus(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;

  document.addEventListener(
    "mouseover",
    (e) => {
      const target = e.target as Element | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (anchor) strip(anchor);
    },
    true,
  );

  document.addEventListener(
    "mouseout",
    (e) => {
      if (!stripped) return;
      const to = e.relatedTarget as Node | null;
      // Only restore once the pointer actually leaves the stripped link.
      if (!to || !stripped.contains(to)) restore();
    },
    true,
  );

  // Put href back before any native click handling so all click types work.
  document.addEventListener("mousedown", restore, true);
  document.addEventListener("touchstart", restore, true);
  // Keyboard focus: restore so Enter and screen readers get a real link.
  document.addEventListener("focusin", restore, true);
}
