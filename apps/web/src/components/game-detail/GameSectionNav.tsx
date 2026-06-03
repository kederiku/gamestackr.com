import { motion } from "framer-motion";
import { useMemo, useRef } from "react";
import { cn } from "@/lib/cn";
import { useScrollSpyTab } from "@/lib/useScrollSpyTab";

export type GameSectionId = "games" | "playlists" | "versions" | "details";

export interface GameSection {
  id: GameSectionId;
  label: string;
  /** Compteur affiché entre parenthèses à côté du label ("Playlists (12)"). */
  count?: number;
}

interface GameSectionNavProps {
  /** Sections rendues en dur dans la route (cf. games.$slug.tsx). L'ordre
   * dépend de la catégorie du jeu (DLC → Détails en premier, COLLECTION →
   * Jeux inclus en premier, etc.). */
  sections: readonly [GameSection, ...GameSection[]];
}

/**
 * Barre nav sticky de la fiche jeu — scroll-spy + ancres + Ctrl+F friendly.
 *
 * WHY : abandonne le pattern "tabs qui cachent du contenu" — toutes les
 *   sections sont rendues simultanément dans le DOM via `<section id="section-<id>">`.
 *   Bénéfices : SEO complet, Ctrl+F natif fonctionne, pas de re-anim au
 *   switch, pattern éditorial "sommaire" (Letterboxd/IMDb).
 * STRUCTURE :
 *   - Click sur tab → `useScrollSpyTab.select` (smooth scroll + URL `?tab=<id>`)
 *   - Scroll → `active` suit la section la plus haute encore visible
 *   - ←/→ arrow keys naviguent entre tabs
 *   - Underline gradient animée via `layoutId` framer-motion (Apple Music)
 *   - Backward compat URL : `?tab=about` (ancien id) → mappe vers `details`
 * DEPS :
 *   - Props : `sections` (readonly NonEmpty<GameSection>)
 *   - `useScrollSpyTab` (lib) avec aliases
 *   - framer-motion `layoutId`
 */
export function GameSectionNav({ sections }: GameSectionNavProps) {
  // Mémoïse `ids` : sans ça, `sections.map(...)` crée un nouveau tableau à
  // chaque render et déstabilise les deps de l'IntersectionObserver dans
  // useScrollSpyTab (disconnect/reconnect à chaque refetch parent → scroll-spy
  // qui décroche). On dépend de `sections` pour rester correct si l'ordre change.
  //
  // `sections` est un tuple non-vide (`[GameSection, ...GameSection[]]`) : en
  // destructurant tête + reste, le tableau d'ids dérivé conserve la forme
  // non-vide attendue par `useScrollSpyTab` — pas de cast nécessaire.
  const ids = useMemo<readonly [GameSectionId, ...GameSectionId[]]>(() => {
    const [first, ...rest] = sections;
    return [first.id, ...rest.map((s) => s.id)];
  }, [sections]);
  const { active, select, isActive } = useScrollSpyTab<GameSectionId>(ids, {
    aliases: { about: "details" },
  });
  const listRef = useRef<HTMLDivElement>(null);

  const onKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const i = ids.indexOf(active);
    const next = e.key === "ArrowRight" ? (i + 1) % ids.length : (i - 1 + ids.length) % ids.length;
    const target = ids[next];
    if (!target) return;
    select(target);
    const btn = listRef.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next];
    btn?.focus();
  };

  return (
    <div
      // top-14 : sous le Header (h-14). z-40 : sous le Header (z-50) mais au
      // dessus du contenu de page (cf. correction du bug d'overlap header/tabs).
      // Largeur 100% du container parent : c'est la route qui décide via la
      // grille (col main 1fr en desktop, full-width en mobile).
      className="sticky top-14 z-40 border-bg-divider/50 border-b bg-bg/75 backdrop-blur-xl"
      role="tablist"
      aria-label="Sections de la fiche jeu"
      ref={listRef}
    >
      {/* h-16 (64px) pour matcher la hauteur de la sticky toolbar de
       *  /catalogue (py-3 + h-10 = 64px). Cohérence visuelle stricte entre
       *  les sticky bars sous le Header sur toutes les pages. */}
      <div className="flex h-16 items-center gap-1 overflow-x-auto no-scrollbar">
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={isActive(s.id)}
            aria-controls={`section-${s.id}`}
            id={`section-nav-${s.id}`}
            tabIndex={isActive(s.id) ? 0 : -1}
            onClick={() => select(s.id)}
            onKeyDown={onKey}
            className={cn(
              "relative flex h-full shrink-0 items-center px-3.5 font-medium text-sm transition-colors",
              isActive(s.id) ? "text-text" : "text-text-muted hover:text-text",
            )}
          >
            <span>{s.label}</span>
            {s.count !== undefined ? (
              <span
                className={cn(
                  "ml-1.5 font-mono font-normal text-[12px] tabular-nums tracking-normal",
                  isActive(s.id) ? "text-text-muted" : "text-text-dim",
                )}
              >
                ({s.count})
              </span>
            ) : null}
            {isActive(s.id) ? (
              <motion.span
                layoutId="game-section-nav-underline"
                className="absolute right-3 bottom-0 left-3 h-0.5 rounded-full bg-gradient-to-r from-accent-from to-accent-to"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
              />
            ) : null}
          </button>
        ))}
      </div>
    </div>
  );
}
