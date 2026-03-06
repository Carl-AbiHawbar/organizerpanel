import { cn } from "@/lib/utils";

// Wordmark from public folder so you can replace public/tazaker-wordmark.png with your logo; 04 = icon
const WORDMARK_URL = "/tazaker-wordmark.png";
import logoIcon from "@/assets/TAZAKER_Logo-04.png";

interface TazakerLogoProps {
  className?: string;
  showText?: boolean;
  size?: "sm" | "md" | "lg" | "xl" | "2xl";
  inverted?: boolean;
  wordmarkOnly?: boolean;
}

const sizeToHeight: Record<NonNullable<TazakerLogoProps["size"]>, string> = {
  sm: "h-5",
  md: "h-6",
  lg: "h-8",
  xl: "h-10",
  "2xl": "h-20",
};

const wordmarkSizeToHeight: Record<NonNullable<TazakerLogoProps["size"]>, string> = {
  sm: "h-4",
  md: "h-6",
  lg: "h-8",
  xl: "h-10",
  "2xl": "h-20",
};

export const TazakerLogo = ({
  className,
  showText = true,
  size = "md",
  inverted = false,
  wordmarkOnly = false,
}: TazakerLogoProps) => {
  const wordmarkSrc = WORDMARK_URL;

  if (wordmarkOnly) {
    return (
      <img
        src={wordmarkSrc}
        alt="tazaker"
        className={cn("object-contain object-left", wordmarkSizeToHeight[size], "w-auto", className)}
        draggable={false}
      />
    );
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <img
        src={logoIcon}
        alt=""
        aria-hidden
        className={cn("object-contain shrink-0", sizeToHeight[size], "w-auto")}
        draggable={false}
      />
      {showText && (
        <img
          src={wordmarkSrc}
          alt="tazaker"
          className={cn("object-contain", wordmarkSizeToHeight[size], "w-auto")}
          draggable={false}
        />
      )}
    </div>
  );
};
