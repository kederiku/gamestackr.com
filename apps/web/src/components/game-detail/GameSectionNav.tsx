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

/** Sommaire de la fiche. Chaque section reste indexable et accessible par son ancre. */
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
      className="sticky top-16 z-40 border-b border-bg-divider bg-bg"
      role="tablist"
      aria-label="Sections de la fiche jeu"
      ref={listRef}
    >
      <div className="flex h-14 items-center gap-1 overflow-x-auto no-scrollbar">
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
              "relative flex h-full shrink-0 items-center px-2 font-semibold text-sm transition-colors focus-visible:-outline-offset-4 sm:px-3.5",
              isActive(s.id) ? "text-accent" : "text-text-muted hover:text-text",
            )}
          >
            <span>{s.label}</span>
            {s.count !== undefined ? (
              <span
                className={cn(
                  "ml-1.5 font-normal text-xs tabular-nums",
                  isActive(s.id) ? "text-text-muted" : "text-text-dim",
                )}
              >
                ({s.count})
              </span>
            ) : null}
            {isActive(s.id) ? (
              <span aria-hidden className="absolute inset-x-2 bottom-0 h-0.5 bg-accent" />
            ) : null}
          </button>
        ))}
      </div>
    </div>
  );
}
