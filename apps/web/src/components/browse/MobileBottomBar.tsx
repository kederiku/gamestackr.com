import { pluralize } from "@gamestackr/utils";
import { AnimatePresence, motion } from "framer-motion";
import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { useCookieNoticeStore } from "@/consent/store";
import { easeOut, motionDuration } from "@/lib/motion";
import { useReducedMotion } from "@/lib/useReducedMotion";

interface MobileBottomBarProps {
  /** Compteur de résultats actuel à afficher dans la bar. */
  count?: number;
  /** True si la pagination est ouverte (rend "N+" pour signaler qu'il y a
   *  potentiellement plus de jeux derrière). */
  hasMore?: boolean;
  /** Ouvre le FilterSheet — passé depuis browse.tsx. */
  onOpenFilters: () => void;
}

export function formatGameCount(count: number, hasMore = false) {
  return `${count}${hasMore ? "+" : ""} ${pluralize(count, "jeu", "jeux")}`;
}

const SHOW_AFTER_SCROLL_PX = 240;

export function MobileBottomBar({ count, hasMore, onOpenFilters }: MobileBottomBarProps) {
  const reduceMotion = useReducedMotion();
  const noticeDismissed = useCookieNoticeStore((state) => state.dismissed);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!noticeDismissed) return;
    const handler = () => {
      setVisible(window.scrollY > SHOW_AFTER_SCROLL_PX);
    };
    handler(); // initial check au mount
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, [noticeDismissed]);

  // Le bouton du haut reste accessible pendant la lecture du bandeau.
  if (!noticeDismissed) return null;

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={reduceMotion ? false : { y: "100%" }}
          animate={{ y: "0%" }}
          exit={
            reduceMotion
              ? undefined
              : { y: "100%", transition: { duration: motionDuration.fast, ease: easeOut } }
          }
          transition={{ duration: reduceMotion ? 0 : motionDuration.normal, ease: easeOut }}
          className="fixed inset-x-0 bottom-0 z-30 border-bg-divider border-t bg-bg py-3 pr-20 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pl-4 md:hidden"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="font-medium text-sm text-text-muted tabular-nums">
              {count != null && formatGameCount(count, hasMore)}
            </span>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={onOpenFilters}
              className="action-primary px-4"
            >
              <SlidersHorizontal size={16} strokeWidth={2.25} aria-hidden="true" />
              Filtres
            </button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
