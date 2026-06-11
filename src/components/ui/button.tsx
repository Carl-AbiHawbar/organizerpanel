import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/*
 * Monochrome button system: #F6F6D6 cream faces carved with dark inset shadows
 * (engraved top-light / bottom-dark), deep drop shadows on black.
 * Primary (default) buttons carry a thin #AA2C1F rim + soft glow that intensifies
 * on hover — the one signature accent, reserved for the important action.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-[#F6F6D6] text-[#13130D] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.7),inset_0_-3px_8px_rgba(0,0,0,0.30),0_0_0_1px_rgba(170,44,31,0.45),0_0_16px_rgba(170,44,31,0.28),0_6px_20px_rgba(0,0,0,0.55)] hover:bg-[#ECECC2] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.7),inset_0_-3px_8px_rgba(0,0,0,0.30),0_0_0_1px_rgba(170,44,31,0.8),0_0_22px_rgba(170,44,31,0.5),0_6px_22px_rgba(0,0,0,0.6)] active:translate-y-px active:shadow-[inset_0_3px_10px_rgba(0,0,0,0.35),0_0_0_1px_rgba(170,44,31,0.65),0_2px_8px_rgba(0,0,0,0.5)]",
        destructive:
          "bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/35 shadow-[inset_0_1px_0_rgba(229,212,204,0.08),inset_0_-3px_8px_rgba(0,0,0,0.55),0_4px_14px_rgba(0,0,0,0.5)] hover:bg-[#4A120E] hover:border-[#AA2C1F]/60",
        outline:
          "border border-[#F6F6D6]/25 bg-transparent text-[#F6F6D6] shadow-[inset_0_-2px_6px_rgba(0,0,0,0.45)] hover:bg-[#F6F6D6]/10 hover:border-[#F6F6D6]/40",
        secondary:
          "bg-[#1A1A12] text-[#F6F6D6] shadow-[inset_0_1px_0_rgba(246,246,214,0.08),inset_0_-3px_8px_rgba(0,0,0,0.55),0_4px_14px_rgba(0,0,0,0.5)] hover:bg-[#22221A]",
        ghost: "text-[#D8D8B4] hover:bg-[#F6F6D6]/10 hover:text-[#F6F6D6]",
        link: "text-[#F6F6D6] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size }), className)} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
