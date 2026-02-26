import { cn } from "@/lib/utils";
import tazakerIcon from "@/assets/tazaker-icon-new.jpeg";

interface TazakerLogoProps {
  className?: string;
  showText?: boolean;
  size?: "sm" | "md" | "lg";
  inverted?: boolean;
  wordmarkOnly?: boolean;
}

export const TazakerLogo = ({ className, showText = true, size = "md", inverted = false, wordmarkOnly = false }: TazakerLogoProps) => {
  const sizeClasses = {
    sm: "h-6 w-6",
    md: "h-8 w-8",
    lg: "h-10 w-10",
  };

  const textSizeClasses = {
    sm: "text-[13px]",
    md: "text-[15px]",
    lg: "text-[18px]",
  };

  const textColor = inverted ? "text-white" : "text-foreground";

  if (wordmarkOnly) {
    return (
      <span className={cn("font-heading tracking-[0.08em] lowercase", textColor, textSizeClasses[size], className)}>
        tazaker
      </span>
    );
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <img
        src={tazakerIcon}
        alt="tazaker"
        className={cn(sizeClasses[size], "rounded-full object-cover")}
      />
      {showText && (
        <span className={cn("font-heading tracking-[0.08em] lowercase", textColor, textSizeClasses[size])}>
          tazaker
        </span>
      )}
    </div>
  );
};
