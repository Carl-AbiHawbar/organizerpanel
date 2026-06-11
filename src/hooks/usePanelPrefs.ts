import { useCallback, useMemo, useState } from "react";

export interface PanelSectionDef {
  /** Human label shown in the Customize drawer. */
  label: string;
  /** Visible by default? */
  default: boolean;
  /** Optional one-liner under the label. */
  description?: string;
}

export interface PanelPrefs {
  /** sectionKey -> currently visible */
  visible: Record<string, boolean>;
  toggle: (key: string) => void;
  reset: () => void;
  /** Echo of the definitions (drives the Customize drawer UI). */
  sections: Record<string, PanelSectionDef>;
  /** True when any section differs from its default. */
  customized: boolean;
}

const storageKey = (page: string) => `orgpanel:prefs:v1:${page}`;

function readOverrides(page: string): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(storageKey(page));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

/**
 * Per-page widget visibility ("show by toggle, don't overwhelm the default view").
 * Overrides persist in localStorage; unknown keys are ignored so defs can evolve.
 * Pair with <CustomizePanelButton prefs={...}/> from VendorKit for the toggle UI.
 */
export function usePanelPrefs(page: string, sections: Record<string, PanelSectionDef>): PanelPrefs {
  const [overrides, setOverrides] = useState<Record<string, boolean>>(() => readOverrides(page));

  const visible = useMemo(() => {
    const out: Record<string, boolean> = {};
    for (const [key, def] of Object.entries(sections)) {
      out[key] = overrides[key] ?? def.default;
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overrides, JSON.stringify(Object.keys(sections))]);

  const toggle = useCallback(
    (key: string) => {
      setOverrides((prev) => {
        const def = sections[key];
        const current = prev[key] ?? def?.default ?? true;
        const next = { ...prev, [key]: !current };
        try {
          localStorage.setItem(storageKey(page), JSON.stringify(next));
        } catch {
          /* private mode — keep in-memory only */
        }
        return next;
      });
    },
    [page, sections]
  );

  const reset = useCallback(() => {
    setOverrides({});
    try {
      localStorage.removeItem(storageKey(page));
    } catch {
      /* ignore */
    }
  }, [page]);

  const customized = useMemo(
    () => Object.entries(sections).some(([k, def]) => (overrides[k] ?? def.default) !== def.default),
    [overrides, sections]
  );

  return { visible, toggle, reset, sections, customized };
}
