import { useEffect } from "react";
import {
  clearOrganizerSession,
  getOrganizerToken,
  isSessionExpired,
  ORGANIZER_SESSION_EXPIRED_EVENT,
} from "@/services/api";

const POLL_MS = 30_000;

/**
 * Gated panel: there is no auto-login. This watches only for an EXPIRED session
 * and clears it, then notifies the auth guard so the user is sent back to the
 * sign-in page. Demo sessions never expire, so this is a no-op in demo mode.
 */
export function OrganizerSessionSync() {
  useEffect(() => {
    const tick = () => {
      if (getOrganizerToken() && isSessionExpired()) {
        clearOrganizerSession();
        window.dispatchEvent(new Event(ORGANIZER_SESSION_EXPIRED_EVENT));
      }
    };
    tick();
    const id = window.setInterval(tick, POLL_MS);
    return () => window.clearInterval(id);
  }, []);

  return null;
}
