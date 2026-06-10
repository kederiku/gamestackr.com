import { pluralize } from "@gamestackr/utils";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";

interface MobileBottomBarProps {
  /** Compteur de résultats actuel à afficher dans la bar. */
  count: number;
  /** True si la pagination est ouverte (rend "N+" pour signaler qu'il y a
   *  potentiellement plus de jeux derrière). */
  hasMore?: boolean;
  /** Ouvre le FilterSheet — passé depuis browse.tsx. */
  onOpenFilters: () => void;
}

/** Au-delà du seuil de scroll auquel la sticky bar du haut quitte le
 *  viewport. ~200px = à peu près sous le header (56px) + header éditorial
 *  + sticky bar. Au-delà, l'utilisateur n'a plus de contrôle visible pour
 *  ouvrir les filtres → la bottom bar prend le relais. */
const SHOW_AFTER_SCROLL_PX = 240;

/**
 * Sticky bar bottom mobile — compteur + bouton Filtres, visible après scroll.
 *
 * WHY : pattern Booking / Doordash / Etsy — sur les pages de résultats
 *   longs, on évite de forcer le user à scroller jusqu'en haut pour ajuster
 *   ses filtres. Apparaît après `SHOW_AFTER_SCROLL_PX` (~240px), masqué md+.
 * STRUCTURE : `AnimatePresence` slide-up depuis le bas (respecte reduced-
 *   motion), backdrop-blur cohérent avec les autres sticky bars,
 *   safe-area-inset-bottom pour respecter notches/home-indicators iOS.
 * DEPS :
 *   - Props : `count`, `hasMore`, `onOpenFilters` (passé depuis browse.tsx)
 *   - framer-motion (AnimatePresence + useReducedMotion)
 */
export function MobileBottomBar({ count, hasMore, onOpenFilters }: MobileBottomBarProps) {
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = () => {
      setVisible(window.scrollY > SHOW_AFTER_SCROLL_PX);
    };
    handler(); // initial check au mount
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={reduceMotion ? false : { y: 80 }}
          animate={{ y: 0 }}
          exit={reduceMotion ? { y: 80 } : { y: 80 }}
          transition={{
            type: reduceMotion ? "tween" : "spring",
            duration: reduceMotion ? 0 : undefined,
            damping: 25,
            stiffness: 280,
          }}
          // z-30 : sous le Header (z-50) mais au-dessus du content normal.
          // border-t + backdrop-blur cohérent avec les autres sticky bars.
          // safe-area-inset-bottom : respect notches/home-indicators iOS.
          className="fixed inset-x-0 bottom-0 z-30 border-bg-divider border-t bg-bg/75 px-4 py-3 backdrop-blur-xl md:hidden"
          style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))" }}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="font-medium text-sm text-text-muted tabular-nums">
              {count} {pluralize(count, "jeu", "jeux")}
              {hasMore ? "+" : ""}
            </span>
            <button
              type="button"
              onClick={onOpenFilters}
              className="flex h-10 items-center gap-2 rounded-pill bg-gradient-to-r from-accent-from to-accent-to px-5 font-medium text-sm text-white shadow-md transition-all hover:brightness-110 active:scale-[0.98]"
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
