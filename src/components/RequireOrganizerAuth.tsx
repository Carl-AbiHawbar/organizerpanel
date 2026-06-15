import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import {
  getOrganizerToken,
  ORGANIZER_SESSION_STARTED_EVENT,
  ORGANIZER_SESSION_EXPIRED_EVENT,
} from "@/services/api";
import { ORGANIZER_AUTH_PATH } from "@/config/organizerDemo";

/**
 * Gate for the whole organizer panel. Renders its children only while a session
 * token is present; otherwise it redirects to the sign-in page and remembers the
 * intended destination so the login can bounce the user back afterwards.
 *
 * It re-reads the token on the session start/expire events and on cross-tab
 * `storage` changes, so sign-in and sign-out take effect without a manual reload.
 */
export function RequireOrganizerAuth({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [authed, setAuthed] = useState(() => Boolean(getOrganizerToken()));

  useEffect(() => {
    const sync = () => setAuthed(Boolean(getOrganizerToken()));
    sync();
    window.addEventListener(ORGANIZER_SESSION_STARTED_EVENT, sync);
    window.addEventListener(ORGANIZER_SESSION_EXPIRED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ORGANIZER_SESSION_STARTED_EVENT, sync);
      window.removeEventListener(ORGANIZER_SESSION_EXPIRED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  if (!authed) {
    return (
      <Navigate
        to={ORGANIZER_AUTH_PATH}
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return <>{children}</>;
}
