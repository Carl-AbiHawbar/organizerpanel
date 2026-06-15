import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";

interface ResponsiveModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** Action row. On phones it stacks full-width at the sheet bottom. */
  footer?: ReactNode;
  /** Extra classes for the desktop DialogContent (e.g. "sm:max-w-lg"). */
  className?: string;
  /** Block closing (backdrop/escape) while a mutation is in flight. */
  dismissible?: boolean;
}

/**
 * One modal API, two presentations: centered Dialog on >=768px, vaul bottom sheet on phones
 * (drag handle, safe-area padding, keyboard-friendly). Use for every form/detail dialog.
 */
export function ResponsiveModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  dismissible = true,
}: ResponsiveModalProps) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={(o) => (dismissible || !open ? onOpenChange(o) : undefined)} dismissible={dismissible}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            {description ? <DrawerDescription>{description}</DrawerDescription> : null}
          </DrawerHeader>
          <div className="overflow-y-auto overscroll-contain px-4 pb-2">{children}</div>
          {footer ? <DrawerFooter>{footer}</DrawerFooter> : null}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (dismissible || !open ? onOpenChange(o) : undefined)}>
      <DialogContent
        className={cn("sm:max-w-md", className)}
        onInteractOutside={(e) => {
          if (!dismissible) e.preventDefault();
        }}
        onEscapeKeyDown={(e) => {
          if (!dismissible) e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        {children}
        {footer ? <DialogFooter>{footer}</DialogFooter> : null}
      </DialogContent>
    </Dialog>
  );
}

interface ResponsiveConfirmProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  /** Extra detail rendered between description and buttons. */
  children?: ReactNode;
  confirmLabel?: string;
  busyLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  /** Block the confirm action (e.g. nothing eligible / not permitted) while keeping the dialog open. */
  confirmDisabled?: boolean;
  onConfirm: () => void | Promise<void>;
}

/**
 * Confirmation with the same responsive behavior (sheet on phones). Destructive style
 * matches the panel's maroon confirm convention.
 */
export function ResponsiveConfirm({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel,
  busyLabel,
  cancelLabel,
  destructive = false,
  busy = false,
  confirmDisabled = false,
  onConfirm,
}: ResponsiveConfirmProps) {
  const { t } = useLanguage();
  const confirmText = confirmLabel ?? t("kit.confirm");
  const cancelText = cancelLabel ?? t("kit.cancel");
  return (
    <ResponsiveModal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      dismissible={!busy}
      footer={
        <>
          <Button variant="outline" className="h-11 sm:h-10" disabled={busy} onClick={() => onOpenChange(false)}>
            {cancelText}
          </Button>
          <Button
            className={cn(
              "h-11 sm:h-10",
              destructive
                ? "bg-[#3A0D0A] text-[#E5D4CC] border border-[#AA2C1F]/40 hover:bg-[#4A120E]"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            )}
            disabled={busy || confirmDisabled}
            onClick={() => void onConfirm()}
          >
            {busy ? busyLabel || `${confirmText}…` : confirmText}
          </Button>
        </>
      }
    >
      {children}
    </ResponsiveModal>
  );
}
