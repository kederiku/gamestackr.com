import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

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

const TYPE_LABELS: Record<string, string> = {
  COVER_FRONT: "Recto",
  COVER_BACK: "Verso",
  COVER_SLIPCASE: "Étui",
  COVER_DISC: "Disque",
};

/**
 * Lightbox plein écran pour les covers d'une release — zoom + navigation.
 *
 * WHY : affiche les multiples covers d'une release (recto, verso, étui,
 *   disque) en grand format. Implémentation volontairement simple (zoom
 *   par double-click, pas de pinch natif web). Patterns a11y complets
 *   (focus trap, focus retour à l'élément déclencheur, Escape pour fermer).
 * STRUCTURE :
 *   - Portal vers document.body (au-dessus du chrome)
 *   - Backdrop opaque + bouton close (data-lightbox-close)
 *   - Image principale + scale au double-click
 *   - Boutons prev/next si plusieurs covers + label du type (Recto/Verso/…)
 *   - `previousActiveRef` capturé à l'ouverture, focus restauré au close
 * DEPS : framer-motion (AnimatePresence), createPortal (react-dom).
 */
export function CoverLightbox({ covers, initialIndex = 0, open, onClose }: CoverLightboxProps) {
  const [index, setIndex] = useState(initialIndex);
  const [zoomed, setZoomed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  // Sauvegarde l'élément focused au moment de l'ouverture pour restaurer le
  // focus au close (cf. WCAG 2.4.3 Focus Order — un dialog doit rendre le
  // focus à l'élément déclencheur après fermeture).
  const previousActiveRef = useRef<HTMLElement | null>(null);

  // Reset à chaque ouverture (sinon on peut se retrouver sur un index obsolète
  // si le set de covers change).
  useEffect(() => {
    if (open) {
      setIndex(initialIndex);
      setZoomed(false);
    }
  }, [open, initialIndex]);

  // Focus management : capture le focus à l'ouverture, restaure à la fermeture.
  useEffect(() => {
    if (!open) return;
    previousActiveRef.current = document.activeElement as HTMLElement | null;
    // Léger délai pour laisser AnimatePresence monter le DOM avant le focus.
    const t = setTimeout(() => {
      const closeBtn = containerRef.current?.querySelector<HTMLButtonElement>(
        "[data-lightbox-close]",
      );
      closeBtn?.focus();
    }, 50);
    return () => {
      clearTimeout(t);
      previousActiveRef.current?.focus();
    };
  }, [open]);

  const next = useCallback(() => {
    setIndex((i) => (i + 1) % Math.max(covers.length, 1));
    setZoomed(false);
  }, [covers.length]);

  const prev = useCallback(() => {
    setIndex((i) => (i - 1 + covers.length) % Math.max(covers.length, 1));
    setZoomed(false);
  }, [covers.length]);

  // Esc / arrow keys : navigation et fermeture
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, next, prev]);

  // Focus trap : cycle Tab/Shift+Tab à l'intérieur du dialog.
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !containerRef.current) return;
    const focusables = containerRef.current.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };

  if (typeof document === "undefined") return null;

  const cover = covers[index];

  return createPortal(
    <AnimatePresence>
      {open && cover ? (
        <motion.div
          ref={containerRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-overlay-strong"
          onClick={onClose}
          onKeyDown={handleKeyDown}
          role="dialog"
          aria-modal="true"
          aria-label="Visualisation des jaquettes"
        >
          {/* Close button — `data-lightbox-close` permet le focus initial à
           *  l'ouverture (cf. useEffect focus management). */}
          <button
            type="button"
            data-lightbox-close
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
            {TYPE_LABELS[cover.type] ?? cover.type} ({index + 1}/{covers.length})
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
            alt={cover.alt ?? TYPE_LABELS[cover.type] ?? "Jaquette"}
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
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
