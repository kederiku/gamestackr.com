import { COVER_TYPE_LABELS } from "@gamestackr/constants";
import { AnimatePresence, motion, useIsPresent } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { easeOut, motionDuration } from "@/lib/motion";
import { useFocusTrap } from "@/lib/useFocusTrap";
import { useReducedMotion } from "@/lib/useReducedMotion";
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
 *   par clic ou au clavier, pas de pinch natif web). Patterns a11y complets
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
  const [selectedIndex, setSelectedIndex] = useState(initialIndex);
  const index = covers[selectedIndex] ? selectedIndex : 0;
  const captionId = useId();
  const reduceMotion = useReducedMotion();
  const [failedUrl, setFailedUrl] = useState<string>();
  const [zoomed, setZoomed] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const present = useIsPresent();
  useScrollLock(present);
  const containerRef = useFocusTrap<HTMLDivElement>({
    onEscape: onClose,
    initialFocus: closeBtnRef,
    active: present,
  });

  function move(direction: 1 | -1) {
    setSelectedIndex((index + direction + covers.length) % covers.length);
    setZoomed(false);
  }

  const cover = covers[index];
  if (!cover) return null;

  return (
    <motion.div
      ref={containerRef}
      inert={!present}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={
        reduceMotion
          ? undefined
          : { opacity: 0, transition: { duration: motionDuration.fast, ease: easeOut } }
      }
      transition={{ duration: reduceMotion ? 0 : motionDuration.normal, ease: easeOut }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-overlay-strong"
      onClick={onClose}
      onKeyDown={(event) => {
        if (
          covers.length < 2 ||
          event.defaultPrevented ||
          event.nativeEvent.isComposing ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey
        )
          return;
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        move(event.key === "ArrowRight" ? 1 : -1);
      }}
      role="dialog"
      aria-modal={present}
      aria-label="Visualisation des jaquettes"
      aria-describedby={captionId}
    >
      {/* Close button — focus initial via `closeBtnRef` (useFocusTrap). */}
      <button
        type="button"
        ref={closeBtnRef}
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="absolute top-4 right-4 z-10 action-icon"
        aria-label="Fermer"
      >
        <X size={22} strokeWidth={2.5} />
      </button>

      {/* Cover label */}
      <div
        id={captionId}
        aria-live="polite"
        aria-atomic="true"
        className="absolute top-4 left-4 z-10 max-w-[65%] rounded-button bg-bg-elevated px-3 py-2 text-sm text-text"
      >
        {COVER_TYPE_LABELS[cover.type] ?? cover.type} ({index + 1}/{covers.length})
      </div>

      {/* Prev / Next */}
      {covers.length > 1 ? (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              move(-1);
            }}
            className="absolute left-4 z-10 action-icon size-12"
            aria-label="Jaquette précédente"
          >
            <ChevronLeft size={28} strokeWidth={2.5} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              move(1);
            }}
            className="absolute right-4 z-10 action-icon size-12"
            aria-label="Jaquette suivante"
          >
            <ChevronRight size={28} strokeWidth={2.5} />
          </button>
        </>
      ) : null}

      {cover.url === failedUrl ? (
        <p role="status" className="max-w-[52%] text-center text-text-muted">
          Image indisponible
        </p>
      ) : (
        <button
          type="button"
          aria-label="Agrandir la jaquette"
          aria-pressed={zoomed}
          className={zoomed ? "cursor-zoom-out" : "cursor-zoom-in"}
          onClick={(event) => {
            event.stopPropagation();
            setZoomed((value) => !value);
          }}
        >
          <motion.img
            key={cover.url}
            src={cover.url}
            onError={() => setFailedUrl(cover.url)}
            alt={cover.alt ?? COVER_TYPE_LABELS[cover.type] ?? "Jaquette"}
            initial={reduceMotion ? false : { opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: zoomed ? 1.6 : 1 }}
            transition={{ duration: reduceMotion ? 0 : motionDuration.normal, ease: easeOut }}
            className="max-h-[90dvh] max-w-[90vw] object-contain"
            draggable={false}
          />
        </button>
      )}
    </motion.div>
  );
}
