import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import {
  clearOrganizerSession,
  getOrganizerToken,
  getSessionExpiresAt,
  isSessionExpired,
  ORGANIZER_SESSION_EXPIRED_EVENT,
} from "@/services/api";

const POLL_MS = 15_000;

export function OrganizerSessionSync() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const expireNow = useCallback(() => {
    if (!getOrganizerToken()) return;
    clearOrganizerSession();
    toast({
      title: "Session ended",
      description: "Your session has expired. Refresh the page or sign in again to continue.",
      variant: "destructive",
    });
    window.dispatchEvent(new Event(ORGANIZER_SESSION_EXPIRED_EVENT));
    if (location.pathname.startsWith("/vendor") && location.pathname !== "/vendor/auth") {
      navigate("/vendor/auth", { replace: true });
    }
  }, [navigate, location.pathname, toast]);

  useLayoutEffect(() => {
    if (!getOrganizerToken() || !isSessionExpired()) return;
    clearOrganizerSession();
    toast({
      title: "Session ended",
      description: "Your session had expired. Sign in again to continue.",
      variant: "destructive",
    });
    window.dispatchEvent(new Event(ORGANIZER_SESSION_EXPIRED_EVENT));
    const path = window.location.pathname;
    if (path.startsWith("/vendor") && path !== "/vendor/auth") {
      navigate("/vendor/auth", { replace: true });
    }
  }, [navigate, toast]);

  useEffect(() => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    const token = getOrganizerToken();
    const exp = getSessionExpiresAt();
    if (!token || !exp) return;
    if (isSessionExpired()) {
      expireNow();
      return;
    }
    const ms = new Date(exp).getTime() - Date.now();
    if (ms <= 0) {
      expireNow();
      return;
    }
    timeoutRef.current = window.setTimeout(() => expireNow(), ms);
    return () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [location.pathname, expireNow]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (getOrganizerToken() && isSessionExpired()) expireNow();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [expireNow]);

  return null;
}
