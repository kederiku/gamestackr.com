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
  const { select, isActive } = useScrollSpyTab<GameSectionId>(ids, {
    aliases: { about: "details" },
  });
  const listRef = useRef<HTMLElement>(null);

  function onKey(e: React.KeyboardEvent<HTMLAnchorElement>, index: number) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    let next: number;
    switch (e.key) {
      case "ArrowLeft":
        next = (index + ids.length - 1) % ids.length;
        break;
      case "ArrowRight":
        next = (index + 1) % ids.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = ids.length - 1;
        break;
      default:
        return;
    }
    e.preventDefault();
    listRef.current?.querySelectorAll("a")[next]?.focus();
  }

  return (
    <nav
      className="sticky top-16 z-40 border-b border-bg-divider bg-bg"
      aria-label="Sections de la fiche jeu"
      ref={listRef}
    >
      <div className="flex h-14 items-center gap-1 overflow-x-auto no-scrollbar">
        {sections.map((s, index) => (
          <a
            key={s.id}
            href={`#section-${s.id}`}
            aria-current={isActive(s.id) ? "location" : undefined}
            id={`section-nav-${s.id}`}
            onClick={(event) => {
              if (
                event.button !== 0 ||
                event.altKey ||
                event.ctrlKey ||
                event.metaKey ||
                event.shiftKey
              )
                return;
              event.preventDefault();
              select(s.id);
              document.getElementById(`section-${s.id}`)?.focus({ preventScroll: true });
            }}
            onKeyDown={(event) => onKey(event, index)}
            className={cn(
              "nav-indicator after:inset-x-2 flex h-full shrink-0 items-center px-2 font-semibold text-sm transition-colors focus-visible:-outline-offset-4 sm:px-3.5",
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
          </a>
        ))}
      </div>
    </nav>
  );
}
