import { useEffect } from "react";
import { ensureOrganizerSession, getOrganizerToken, isSessionExpired } from "@/services/api";

const POLL_MS = 30_000;

/**
 * No-login panel: keep the organizer session alive. If the stored session is
 * missing or expired, silently re-establish one via /auth/auto (or the demo
 * token in demo builds). There is no sign-in page to redirect to.
 */
export function OrganizerSessionSync() {
  useEffect(() => {
    const tick = () => {
      const token = getOrganizerToken();
      if (!token || isSessionExpired()) void ensureOrganizerSession(true);
    };
    tick();
    const id = window.setInterval(tick, POLL_MS);
    return () => window.clearInterval(id);
  }, []);

  return null;
}
