// iOS-style pill switch that flips the whole panel between the dark and light
// theme. Green when light mode is on (like an iPhone toggle); the sliding knob
// carries a sun (light) / moon (dark) so the current mode reads at a glance.
// Colors here are intentionally FIXED (raw arbitrary values, not `tzc-*`) so the
// control itself looks the same in both themes.
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === "light";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isLight}
      aria-label={isLight ? "Switch to dark theme" : "Switch to light theme"}
      title={isLight ? "Light theme — tap for dark" : "Dark theme — tap for light"}
      onClick={toggleTheme}
      className={cn(
        "relative inline-flex h-7 w-[3.15rem] shrink-0 cursor-pointer items-center rounded-full p-[3px]",
        "transition-colors duration-300 ease-out outline-none",
        "focus-visible:ring-2 focus-visible:ring-[#34C759]/60 focus-visible:ring-offset-0",
        isLight
          ? "bg-[#34C759] shadow-[inset_0_1px_2px_rgba(0,0,0,0.25)]"
          : "bg-[#1c1c17] border border-[#F6F6D6]/15 shadow-[inset_0_1px_2px_rgba(0,0,0,0.6)]",
        className
      )}
    >
      <span
        aria-hidden
        className={cn(
          "inline-flex h-[1.35rem] w-[1.35rem] items-center justify-center rounded-full bg-white",
          "shadow-[0_1px_3px_rgba(0,0,0,0.45)] transition-transform duration-300 ease-out",
          isLight ? "translate-x-[1.35rem]" : "translate-x-0"
        )}
      >
        {isLight ? (
          <Sun className="h-3.5 w-3.5 text-[#B8770A]" />
        ) : (
          <Moon className="h-3.5 w-3.5 text-[#3A0D0A]" />
        )}
      </span>
    </button>
  );
}

export default ThemeToggle;
