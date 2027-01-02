import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { easeOut, motionDuration } from "@/lib/motion";
import { useReducedMotion } from "@/lib/useReducedMotion";

const collapsed = { gridTemplateRows: "0fr", opacity: 0 };
const expanded = { gridTemplateRows: "1fr", opacity: 1 };
const instant = { initial: false, animate: expanded, transition: { duration: 0 } } as const;
const reveal = {
  initial: collapsed,
  animate: expanded,
  exit: collapsed,
  transition: { duration: motionDuration.normal, ease: easeOut },
};

/** Le bouton peut être dans un titre ou à côté d’un lien distinct du panneau. */
export function useDisclosure(panelId: string, open: boolean, onToggle: () => void) {
  const trigger = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  return { panelId, open, onToggle, trigger, reduced };
}

interface DisclosureProps extends ReturnType<typeof useDisclosure> {
  children: ReactNode;
  className?: string;
}

interface DisclosureButtonProps extends DisclosureProps {
  "aria-label"?: string;
  teaser?: string;
  iconClassName?: string;
}

export function DisclosureButton({
  panelId,
  open,
  onToggle,
  trigger,
  children,
  className,
  reduced,
  teaser,
  iconClassName,
  "aria-label": label,
}: DisclosureButtonProps) {
  return (
    <button
      ref={trigger}
      type="button"
      aria-label={label}
      aria-expanded={open}
      aria-controls={panelId}
      onClick={onToggle}
      className={cn(
        "group/disclosure flex w-full touch-manipulation items-center gap-3 text-left transition-colors",
        className,
      )}
    >
      {teaser ? (
        <span className="flex min-w-0 flex-col">
          {children}
          <span aria-hidden={open}>
            <AnimatePresence initial={false}>
              {!open && (
                <motion.span key="teaser" className="grid" {...(reduced ? instant : reveal)}>
                  <span className="min-h-0 truncate text-text-dim text-sm">{teaser}</span>
                </motion.span>
              )}
            </AnimatePresence>
          </span>
        </span>
      ) : (
        children
      )}
      <span
        className={cn(
          "ml-auto grid shrink-0 place-items-center transition-colors",
          open ? "text-accent" : "text-text-muted group-hover/disclosure:text-text",
          iconClassName,
        )}
      >
        <ChevronDown size={20} aria-hidden="true" className="disclosure-icon" />
      </span>
    </button>
  );
}

/** La grille suit les changements de hauteur pendant le chargement des résultats.
 * Le panneau reste identifiable une fois ses enfants démontés. */
export function DisclosurePanel({
  panelId,
  open,
  onToggle,
  trigger,
  reduced,
  children,
  className,
}: DisclosureProps) {
  const [present, setPresent] = useState(open);
  useEffect(() => {
    if (open) setPresent(true);
  }, [open]);

  return (
    <div
      id={panelId}
      hidden={!open && (!present || reduced)}
      inert={!open}
      aria-hidden={!open}
      className={cn(!open && "pointer-events-none")}
      onKeyDown={(event) => {
        if (!open || event.key !== "Escape" || event.defaultPrevented) return;
        event.stopPropagation();
        trigger.current?.focus();
        onToggle();
      }}
    >
      <AnimatePresence initial={false} onExitComplete={() => setPresent(false)}>
        {open && (
          <motion.div key="panel" className="grid" {...(reduced ? instant : reveal)}>
            <div className="min-h-0 min-w-0 overflow-y-clip">
              <div className={className}>{children}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
