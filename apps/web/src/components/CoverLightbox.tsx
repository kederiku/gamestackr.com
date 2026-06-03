import { COVER_TYPE_LABELS } from "@gamestackr/constants";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFocusTrap } from "@/lib/useFocusTrap";
import { useScrollLock } from "@/lib/useScrollLock";

export interface LightboxCover {
  url: string;
  type: string; // COVER_FRONT | COVER_BACK | COVER_SLIPCASE | COVER_DISC
  alt?: string;
}

interface CoverLightboxProps {
  covers: LightboxCover[];
  /** Index du cover affiché initialement quand le lightbox s'ouvre. */
  initialIndex?: number;
  /** `null` = lightbox fermée. */
  open: boolean;
  onClose: () => void;
}

/**
 * Lightbox plein écran pour les covers d'une release — zoom + navigation.
 *
 * WHY : affiche les multiples covers d'une release (recto, verso, étui,
 *   disque) en grand format. Implémentation volontairement simple (zoom
 *   par double-click, pas de pinch natif web). Patterns a11y complets
 *   (focus trap, focus retour à l'élément déclencheur, scroll-lock body,
 *   Escape pour fermer) — factorisés via `useFocusTrap` + `useScrollLock`.
 * STRUCTURE :
 *   - Portal vers document.body (au-dessus du chrome)
 *   - Le contenu vit dans `<LightboxContent>`, monté/démonté avec `open` :
 *     c'est ce mount/unmount qui pilote les hooks a11y (trap + scroll-lock).
 * DEPS : framer-motion (AnimatePresence), createPortal (react-dom),
 *   `useFocusTrap` + `useScrollLock` (lib).
 */
export function CoverLightbox({ covers, initialIndex = 0, open, onClose }: CoverLightboxProps) {
  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && covers.length > 0 ? (
        <LightboxContent covers={covers} initialIndex={initialIndex} onClose={onClose} />
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

interface LightboxContentProps {
  covers: LightboxCover[];
  initialIndex: number;
  onClose: () => void;
}

/**
 * Contenu de la lightbox — monté uniquement quand `open`. Le montage/démontage
 * déclenche `useFocusTrap` (focus initial sur le bouton fermer, piège Tab,
 * restauration du focus au déclencheur) et `useScrollLock` (verrou body).
 */
function LightboxContent({ covers, initialIndex, onClose }: LightboxContentProps) {
  const [index, setIndex] = useState(initialIndex);
  const [zoomed, setZoomed] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useScrollLock();
  const containerRef = useFocusTrap<HTMLDivElement>({
    onEscape: onClose,
    initialFocus: closeBtnRef,
  });

  const next = useCallback(() => {
    setIndex((i) => (i + 1) % Math.max(covers.length, 1));
    setZoomed(false);
  }, [covers.length]);

  const prev = useCallback(() => {
    setIndex((i) => (i - 1 + covers.length) % Math.max(covers.length, 1));
    setZoomed(false);
  }, [covers.length]);

  // Flèches ←/→ : navigation entre covers (Escape est géré par useFocusTrap).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

  const cover = covers[index];
  if (!cover) return null;

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-overlay-strong"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Visualisation des jaquettes"
    >
      {/* Close button — focus initial via `closeBtnRef` (useFocusTrap). */}
      <button
        type="button"
        ref={closeBtnRef}
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="absolute top-4 right-4 z-10 flex size-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20"
        aria-label="Fermer"
      >
        <X size={22} strokeWidth={2.5} />
      </button>

      {/* Cover label */}
      <div className="absolute top-4 left-4 z-10 rounded-full bg-white/10 px-3 py-1.5 text-sm text-white backdrop-blur">
        {COVER_TYPE_LABELS[cover.type] ?? cover.type} ({index + 1}/{covers.length})
      </div>

      {/* Prev / Next */}
      {covers.length > 1 ? (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              prev();
            }}
            className="absolute left-4 z-10 flex size-12 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20"
            aria-label="Cover précédente"
          >
            <ChevronLeft size={28} strokeWidth={2.5} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            className="absolute right-4 z-10 flex size-12 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20"
            aria-label="Cover suivante"
          >
            <ChevronRight size={28} strokeWidth={2.5} />
          </button>
        </>
      ) : null}

      {/* Image */}
      <motion.img
        key={cover.url}
        src={cover.url}
        alt={cover.alt ?? COVER_TYPE_LABELS[cover.type] ?? "Jaquette"}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: zoomed ? 1.6 : 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.2 }}
        className="max-h-[90vh] max-w-[90vw] cursor-zoom-in object-contain"
        style={{ cursor: zoomed ? "zoom-out" : "zoom-in" }}
        onClick={(e) => {
          e.stopPropagation();
          setZoomed((z) => !z);
        }}
        draggable={false}
      />
    </motion.div>
  );
}
