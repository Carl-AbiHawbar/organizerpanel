// Theme (dark ⇄ light) provider. Dark is the default; toggling adds `.light` to
// <html>, which flips every --tz-* palette var + the shadcn tokens + the bespoke
// component overrides (see index.css / theme-vars.generated.css). Choice persists
// in localStorage and an inline <head> script in index.html applies it pre-paint
// so there's no dark→light flash on load.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { preloadOrgEmblems } from "@/lib/organizerBrand";

export type Theme = "dark" | "light";
const STORAGE_KEY = "tz-org-theme";
// #010101 not #000000 — iOS Safari refuses pure-black theme-color (same gotcha as Elio's Home hero).
const META_COLOR = { dark: "#010101", light: "#F6F6D6" } as const;

function readStored(): Theme | null {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    return s === "light" || s === "dark" ? s : null;
  } catch {
    return null;
  }
}

function getInitial(): Theme {
  // The pre-paint head script already set the class — trust it first.
  if (typeof document !== "undefined" && document.documentElement.classList.contains("light")) {
    return "light";
  }
  return readStored() ?? "dark";
}

function apply(theme: Theme) {
  const el = document.documentElement;
  el.classList.toggle("light", theme === "light");
  el.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", META_COLOR[theme]);
}

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (t: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(getInitial);

  useEffect(() => {
    apply(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* private mode / storage disabled — theme still works for the session */
    }
  }, [theme]);

  // Warm both emblem variants once at app boot so the dark<->light swap never
  // has to wait on a network fetch (see organizerBrand.ts).
  useEffect(() => {
    preloadOrgEmblems();
  }, []);

  // Keep multiple open tabs in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && (e.newValue === "light" || e.newValue === "dark")) {
        setThemeState(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setTheme = useCallback((t: Theme) => setThemeState(t), []);
  const toggleTheme = useCallback(
    () => setThemeState((t) => (t === "light" ? "dark" : "light")),
    []
  );

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within a ThemeProvider");
  return ctx;
}
