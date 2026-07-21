import { useMemo } from "react";
import { useTheme } from "@/contexts/ThemeContext";

// Concrete chart colors that track the theme.
// Recharts renders `fill`/`stroke` as SVG ATTRIBUTES, which don't resolve CSS
// `var()` — so the theme-var trick used for Tailwind classes can't reach charts.
// Instead we key a small palette off the current theme; on toggle `useTheme()`
// re-renders and the charts recolor. Values mirror the light map in
// scripts/theme/gen-theme.mjs so charts stay in sync with the rest of the UI.
export interface ChartInk {
  ink: string; // primary line/bar/area (cream on dark → near-black on cream)
  ink2: string; // secondary ink
  muted: string; // muted series / labels
  dim: string; // axis ticks / faint text
  red: string; // brand red accent (reads on both — unchanged)
  green: string;
  peach: string;
  maroon: string;
  gold: string;
  /** 8-way categorical series (ticket types etc.). */
  series: string[];
  /** Gauge / stacked-segment track darks → light on cream. */
  gauge: [string, string, string];
}

const DARK: ChartInk = {
  ink: "#F6F6D6",
  ink2: "#E8E8C4",
  muted: "#9C9C78",
  dim: "#6E6E54",
  red: "#AA2C1F",
  green: "#8C8A5A",
  peach: "#E5B8A0",
  maroon: "#3A0D0A",
  gold: "#DCDCB0",
  series: ["#AA2C1F", "#F6F6D6", "#E8E8C4", "#8C8A5A", "#E5B8A0", "#9C9C78", "#3A0D0A", "#DCDCB0"],
  gauge: ["#3A3A2C", "#2A2A20", "#222219"],
};

const LIGHT: ChartInk = {
  ink: "#171008",
  ink2: "#2A2416",
  muted: "#6B6549",
  dim: "#928B69",
  red: "#AA2C1F",
  green: "#5C5A2E",
  peach: "#8A5A38",
  maroon: "#3A0D0A",
  gold: "#9A7B1E",
  series: ["#AA2C1F", "#171008", "#2A2416", "#5C5A2E", "#8A5A38", "#6B6549", "#3A0D0A", "#9A7B1E"],
  gauge: ["#BEBA90", "#D0CEA8", "#DCDAB6"],
};

export function useChartInk(): ChartInk {
  const { theme } = useTheme();
  return useMemo(() => (theme === "light" ? LIGHT : DARK), [theme]);
}
