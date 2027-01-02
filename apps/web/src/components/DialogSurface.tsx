import type { ReactNode, RefObject } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";
import { useFocusTrap } from "@/lib/useFocusTrap";
import { useScrollLock } from "@/lib/useScrollLock";

interface DialogSurfaceProps {
  titleId: string;
  descriptionId?: string;
  initialFocus?: RefObject<HTMLElement | null>;
  fallbackFocus?: RefObject<HTMLElement | null>;
  onDismiss: () => void;
  children: ReactNode;
  destructive?: boolean;
  variant?: "center" | "sheet";
}

/** À monter seulement quand le dialogue est ouvert. Le portail l’isole des
 * transformations du parent. La fermeture restitue immédiatement le focus. */
export function DialogSurface({
  titleId,
  descriptionId,
  initialFocus,
  fallbackFocus,
  onDismiss,
  children,
  destructive = false,
  variant = "center",
}: DialogSurfaceProps) {
  useScrollLock();
  const dialogRef = useFocusTrap<HTMLDivElement>({
    onEscape: onDismiss,
    initialFocus,
    fallbackFocus,
  });
  if (typeof document === "undefined") return null;
  const sheet = variant === "sheet";
  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className={cn(
        "fixed inset-0 z-[100] flex justify-center",
        sheet ? "items-end" : "items-center p-4",
      )}
    >
      <div
        aria-hidden="true"
        onClick={onDismiss}
        className="backdrop-in absolute inset-0 cursor-default bg-overlay-strong"
      />
      <div
        className={cn(
          "relative w-full bg-bg-elevated shadow-popover",
          sheet
            ? "sheet-in flex h-[90dvh] max-w-xl flex-col rounded-t-modal pb-[env(safe-area-inset-bottom)]"
            : "dialog-in max-h-full max-w-md overflow-y-auto overscroll-contain rounded-modal border p-5 sm:p-6",
          destructive ? "border-danger/30" : "border-bg-divider",
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
