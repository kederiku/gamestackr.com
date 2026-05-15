import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

interface MobileMetaAccordionProps {
  children: React.ReactNode;
  /** Petit aperçu des méta du jeu (ex: "2015 · CD Projekt · 5 plateformes")
   *  affiché sous le label quand l'accordion est fermé. Aide l'utilisateur à
   *  comprendre ce qu'il y a derrière le bouton avant de cliquer. Caché
   *  quand l'accordion est ouvert (le contenu est alors visible). */
  teaser?: string;
}

const STORAGE_KEY = "gamestackr.game-detail.meta-expanded";

/** Wrapper accordion mobile autour de `GameMetaSidebar`. Placé entre le bloc
 * titre/description du hero et la nav de sections.
 *
 * Fermé par défaut (le fold mobile est précieux ; l'utilisateur curieux
 * l'ouvre, et son choix persiste pour les fiches suivantes via localStorage).
 * Animé via Framer Motion height.
 *
 * Pourquoi ce composant uniquement mobile : sur desktop la sidebar est
 * sticky à droite (toujours visible). Sur mobile elle s'empilerait verticale
 * et écraserait le fold — d'où l'accordion. */
export function MobileMetaAccordion({ children, teaser }: MobileMetaAccordionProps) {
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(STORAGE_KEY) === "true";
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEY, String(open));
  }, [open]);

  return (
    <div className="border-bg-divider/40 border-t border-b">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-bg-elevated/50"
        aria-expanded={open}
        aria-controls="game-meta-accordion-panel"
      >
        <span className="flex min-w-0 flex-col">
          <span className="font-medium text-sm text-text">Détails du jeu</span>
          {teaser && !open ? (
            <span className="mt-0.5 truncate text-text-dim text-xs">{teaser}</span>
          ) : null}
        </span>
        <ChevronDown
          size={18}
          strokeWidth={2}
          className={cn(
            "shrink-0 text-text-muted transition-transform duration-200",
            open ? "rotate-180" : "",
          )}
          aria-hidden="true"
        />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            key="meta-panel"
            id="game-meta-accordion-panel"
            initial={reduceMotion ? false : { height: 0, opacity: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">{children}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
