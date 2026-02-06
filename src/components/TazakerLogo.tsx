import { cn } from "@/lib/utils";
import tazakerIcon from "@/assets/tazaker-icon.jpeg";

interface TazakerLogoProps {
  className?: string;
  showText?: boolean;
  size?: "sm" | "md" | "lg";
  inverted?: boolean;
}

export const TazakerLogo = ({ className, showText = true, size = "md", inverted = false }: TazakerLogoProps) => {
  const sizeClasses = {
    sm: "h-6 w-6",
    md: "h-8 w-8", 
    lg: "h-10 w-10",
  };

  const textSizeClasses = {
    sm: "text-lg",
    md: "text-xl",
    lg: "text-2xl",
  };

  const textColor = inverted ? "text-white" : "text-foreground";

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <img 
        src={tazakerIcon} 
        alt="tazaker" 
        className={cn(sizeClasses[size], "rounded-full object-cover")}
      />
      {showText && (
        <span className={cn("font-heading", textColor, textSizeClasses[size])}>
          TAZAKER
        </span>
      )}
    </div>
  );
};