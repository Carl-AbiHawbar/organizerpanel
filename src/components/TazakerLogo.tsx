import { cn } from "@/lib/utils";

interface TazakerLogoProps {
  className?: string;
  showText?: boolean;
  size?: "sm" | "md" | "lg";
}

export const TazakerLogo = ({ className, showText = true, size = "md" }: TazakerLogoProps) => {
  const sizeClasses = {
    sm: "h-5 w-5",
    md: "h-6 w-6", 
    lg: "h-8 w-8",
  };

  const textSizeClasses = {
    sm: "text-lg",
    md: "text-xl",
    lg: "text-2xl",
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {/* Stylized 't' logo with ticket stub */}
      <svg
        viewBox="0 0 40 40"
        className={cn(sizeClasses[size], "text-primary")}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Main 't' shape */}
        <path
          d="M20 8C14 8 10 12 10 18V32C10 34 12 36 14 36H18C20 36 22 34 22 32V22H28V18H22V14C22 12 20 10 18 10"
          fill="currentColor"
        />
        {/* Ticket stub accent */}
        <path
          d="M26 6L32 12L28 16L22 10L26 6Z"
          fill="hsl(354 50% 25%)"
        />
        {/* Ticket perforations */}
        <circle cx="24" cy="8" r="1" fill="hsl(354 85% 55%)" />
        <circle cx="28" cy="12" r="1" fill="hsl(354 85% 55%)" />
      </svg>

      {showText && (
        <span className={cn("font-heading font-bold text-primary", textSizeClasses[size])}>
          tazaker
        </span>
      )}
    </div>
  );
};
