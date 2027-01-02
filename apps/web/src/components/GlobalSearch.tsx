/**
 * Recherche globale multi-entités — trigger dans le header, modal centrée.
 *
 * WHY : pattern Linear / Vercel / GitHub. Point d'entrée unique pour
 *   trouver n'importe quoi dans l'app (jeux, studios, créateurs, franchises)
 *   sans devoir naviguer dans la taxonomie. Raccourci ⌘K / Ctrl+K global.
 * STRUCTURE (après split lazy — perf chemin critique) :
 *   - `GlobalSearch` (ici) : entry, gère open/close + raccourci ⌘K
 *   - `GlobalSearchTrigger` (ici) : pill button du header (icône + placeholder
 *     + kbd hint), ouvre la modal au click — AUCUNE animation ici
 *   - `GlobalSearchPanel` (search/, **React.lazy**) : AnimatePresence +
 *     modal + résultats + framer-motion — chargé à la première ouverture
 *     (ou préchargé au focus/hover du trigger). Garde framer-motion hors
 *     du chunk `_layout` monté sur toutes les routes ; le panneau ne
 *     s'ouvre qu'après interaction client → pas d'enjeu SSR.
 * DEPS : `cn` uniquement — tout le reste (framer-motion, hooks de data,
 *   portal) vit dans le chunk lazy du panneau.
 */

import { Search } from "lucide-react";
import { lazy, type RefObject, Suspense, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

const GlobalSearchPanel = lazy(() =>
  import("./search/GlobalSearchPanel").then((m) => ({ default: m.GlobalSearchPanel })),
);

/** Précharge le chunk lazy du panneau (framer-motion + résultats) dès que
 *  l'utilisateur signale une intention (hover/focus du trigger) — l'ouverture
 *  paraît instantanée sans payer le chunk sur toutes les pages. */
function preloadPanel() {
  void import("./search/GlobalSearchPanel");
}

interface GlobalSearchProps {
  className?: string;
}

export function GlobalSearch({ className }: GlobalSearchProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Le panneau lazy n'est monté qu'à partir de la première ouverture, puis
  // RESTE monté (l'AnimatePresence interne préserve l'animation de sortie ;
  // `open` pilote la présence du modal).
  const [hasOpened, setHasOpened] = useState(false);

  const openPanel = () => {
    setHasOpened(true);
    setOpen(true);
  };

  // Raccourci clavier global ⌘K / Ctrl+K. Bloqué si l'utilisateur tape
  // déjà dans un input/textarea/contenteditable (sinon on intercepte les
  // raccourcis natifs du navigateur dans les champs).
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const isShortcut =
        !e.altKey &&
        !e.shiftKey &&
        !e.isComposing &&
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k";
      if (!isShortcut || e.defaultPrevented || document.querySelector('[aria-modal="true"]'))
        return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      setHasOpened(true);
      setOpen(true);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className={cn("relative", className)}>
      <GlobalSearchTrigger triggerRef={triggerRef} onClick={openPanel} onIntent={preloadPanel} />
      {hasOpened ? (
        <Suspense fallback={null}>
          <GlobalSearchPanel open={open} triggerRef={triggerRef} onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
    </div>
  );
}

interface GlobalSearchTriggerProps {
  triggerRef: RefObject<HTMLButtonElement | null>;
  onClick: () => void;
  /** Intention d'ouverture (hover / focus) → précharge le chunk du panneau. */
  onIntent: () => void;
}

/** Bouton de recherche qui remplace l'input du header. Ressemble à un champ
 *  search inactif (search icon + placeholder + kbd hint à droite). Click
 *  ouvre la modal. Hide kbd hint sur mobile (manque de place). */
function GlobalSearchTrigger({ triggerRef, onClick, onIntent }: GlobalSearchTriggerProps) {
  const [modifier, setModifier] = useState("Ctrl");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setModifier("⌘");
  }, []);
  return (
    <button
      ref={triggerRef}
      type="button"
      onClick={(event) => {
        event.currentTarget.focus();
        onClick();
      }}
      onFocus={onIntent}
      onMouseEnter={onIntent}
      aria-label="Rechercher un jeu, studio, créateur ou franchise"
      aria-keyshortcuts="Control+k Meta+k"
      aria-haspopup="dialog"
      className="@container group/trigger flex size-11 items-center justify-center gap-2.5 rounded-button text-left text-sm text-text-muted transition-colors hover:bg-bg-chip hover:text-text sm:w-full sm:justify-start sm:border sm:border-bg-divider sm:bg-bg-elevated sm:px-3"
    >
      <Search
        size={20}
        strokeWidth={2}
        aria-hidden
        className="shrink-0 group-hover/trigger:text-accent"
      />
      <span className="hidden flex-1 truncate sm:block">
        Rechercher<span className="@min-[265px]:inline hidden"> un jeu, studio</span>…
      </span>
      <kbd className="hidden shrink-0 items-center gap-1 rounded bg-bg-chip px-1.5 py-0.5 font-mono text-text-muted text-xs sm:inline-flex">
        {modifier} K
      </kbd>
    </button>
  );
}
