import { useGroupedReleasesByPlatform } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useCountries } from "@/api/queries";
import { CoverLightbox, type LightboxCover } from "./CoverLightbox";
import { ReleaseCard } from "./ReleaseCard";

type GameRelease = components["schemas"]["GameReleaseNested"];

interface ReleasesSheetProps {
  open: boolean;
  onClose: () => void;
  gameName: string;
  releases: GameRelease[];
}

/** Sheet (mobile : slide-up depuis le bas, desktop : modal centré) qui liste
 * toutes les versions d'un jeu groupées par plateforme. Chaque card est expandable
 * pour révéler back/slipcase/disc + barcode. Click cover → lightbox plein écran.
 *
 * Implémentation 100% locale (pas de Radix/Headless UI) — framer-motion +
 * createPortal suffit pour ce niveau de complexité.
 */
export function ReleasesSheet({ open, onClose, gameName, releases }: ReleasesSheetProps) {
  const { data: allCountries } = useCountries();
  const countriesByCode = useMemo(
    () => new Map((allCountries ?? []).map((c) => [c.code, c])),
    [allCountries],
  );

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxCovers, setLightboxCovers] = useState<LightboxCover[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  // Esc to close (le lightbox a son propre handler, on s'efface s'il est ouvert).
  useEffect(() => {
    if (!open || lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, lightboxOpen, onClose]);

  // Body scroll lock pendant que le sheet est ouvert
  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [open]);

  const groupedByPlatform = useGroupedReleasesByPlatform(releases);

  const handleOpenLightbox = (covers: LightboxCover[], initialIndex: number) => {
    setLightboxCovers(covers);
    setLightboxIndex(initialIndex);
    setLightboxOpen(true);
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <>
      <AnimatePresence>
        {open ? (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
              onClick={onClose}
              aria-hidden="true"
            />
            {/* Sheet : bottom sheet sur mobile, dialog centré sur desktop */}
            <motion.div
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: "spring", damping: 30, stiffness: 280 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="releases-sheet-title"
              className="fixed inset-x-0 bottom-0 z-50 flex max-h-[90vh] flex-col rounded-t-2xl bg-bg shadow-2xl sm:inset-x-auto sm:top-1/2 sm:right-1/2 sm:bottom-auto sm:max-h-[85vh] sm:w-full sm:max-w-2xl sm:translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
            >
              {/* Drag handle (visible mobile uniquement) */}
              <div className="flex justify-center pt-3 pb-1 sm:hidden">
                <div className="h-1.5 w-10 rounded-full bg-bg-elevated" />
              </div>

              {/* Header */}
              <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-3 sm:pt-5">
                <div className="min-w-0 flex-1">
                  <h2 id="releases-sheet-title" className="font-bold text-text text-xl">
                    Versions
                  </h2>
                  <p className="mt-0.5 truncate text-sm text-text-muted">{gameName}</p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-bg-elevated text-text-muted transition-colors hover:bg-bg-hover hover:text-text"
                  aria-label="Fermer"
                >
                  <X size={18} strokeWidth={2.5} />
                </button>
              </div>

              {/* Body : liste scrollable */}
              <div className="flex-1 overflow-y-auto px-5 pb-6">
                {groupedByPlatform.length === 0 ? (
                  <p className="py-12 text-center text-sm text-text-muted">
                    Aucune version disponible pour ce jeu.
                  </p>
                ) : (
                  <div className="space-y-5">
                    {groupedByPlatform.map((group) => (
                      <section key={group.platform.id}>
                        <div className="mb-2 flex items-baseline justify-between">
                          <h3 className="font-semibold text-text">{group.platform.name}</h3>
                          <span className="text-text-dim text-xs">
                            {group.items.length} version{group.items.length > 1 ? "s" : ""}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {group.items.map((release, idx) => (
                            <ReleaseCard
                              // Composite défensive : id en théorie suffit, on ajoute
                              // idx + edition en fallback pour résilience au cache stale.
                              key={`${release.id ?? `idx-${idx}`}-${release.edition || "std"}`}
                              release={release}
                              gameName={gameName}
                              countriesByCode={countriesByCode}
                              onOpenLightbox={handleOpenLightbox}
                            />
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>

      <CoverLightbox
        open={lightboxOpen}
        covers={lightboxCovers}
        initialIndex={lightboxIndex}
        onClose={() => setLightboxOpen(false)}
      />
    </>,
    document.body,
  );
}
