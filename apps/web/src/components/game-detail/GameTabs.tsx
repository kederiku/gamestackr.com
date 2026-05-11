import type { components } from "@gamestackr/api-types";
import { useMemo, useRef } from "react";
import { cn } from "@/lib/cn";
import { useUrlTab } from "@/lib/useUrlTab";

export type GameTabId = "games" | "playlists" | "about" | "versions";

const LABELS: Record<GameTabId, string> = {
  games: "Jeux inclus",
  playlists: "Playlists",
  about: "À propos",
  versions: "Versions",
};

interface GameTabsProps {
  /** Game requis pour décider de la visibilité conditionnelle des tabs
   * (ex: ajouter "Jeux inclus" pour une COLLECTION, masquer "Playlists"
   * pour une COLLECTION sans playlist propre). */
  game: components["schemas"]["GameDetail"];
  /** Composant à rendre quand l'onglet `games` est actif (uniquement
   * affiché pour les COLLECTION non vides). */
  games: React.ReactNode;
  /** Composant à rendre quand l'onglet `playlists` est actif. */
  playlists: React.ReactNode;
  about: React.ReactNode;
  versions: React.ReactNode;
}

/** Onglets sticky de la fiche détail jeu. Header collé au top quand on scroll
 * au-delà du hero. Navigation clavier au flèches gauche/droite (a11y de base).
 *
 * L'onglet actif est persisté dans `?tab=<id>` (cf. `useUrlTab`) pour
 * permettre le deep link partageable et le back/forward navigateur.
 *
 * On ne démonte pas les sous-arbres au switch (display:none vs unmount) :
 * react-query garde déjà le cache, et garder le DOM monté évite une re-anim
 * d'entrée à chaque switch. */
export function GameTabs({ game, games, playlists, about, versions }: GameTabsProps) {
  // Composition dynamique :
  // - COLLECTION → "Jeux inclus" en 1er (focus produit), puis Playlists
  //   seulement si le jeu a des playlists propres (sinon onglet vide qui
  //   donnerait l'impression de bug).
  // - Autres catégories → tabs classiques (Playlists, À propos, Versions).
  const tabs = useMemo<readonly [GameTabId, ...GameTabId[]]>(() => {
    if (game.category === "COLLECTION" && (game.included_games?.length ?? 0) > 0) {
      const hasPlaylists = (game.playlists_count ?? 0) > 0;
      return hasPlaylists
        ? ["games", "playlists", "about", "versions"]
        : ["games", "about", "versions"];
    }
    return ["playlists", "about", "versions"];
  }, [game.category, game.included_games, game.playlists_count]);

  const { active, select, isActive } = useUrlTab<GameTabId>(tabs);
  const listRef = useRef<HTMLDivElement>(null);

  const onKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const i = tabs.indexOf(active);
    const next = e.key === "ArrowRight" ? (i + 1) % tabs.length : (i - 1 + tabs.length) % tabs.length;
    const target = tabs[next];
    if (!target) return;
    select(target);
    // Focus visuel : on déplace le focus sur le bouton du nouvel onglet.
    const btn = listRef.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next];
    btn?.focus();
  };

  return (
    <>
      <div
        className="sticky top-0 z-20 mx-auto mt-7 max-w-4xl border-bg-divider/50 border-b bg-bg/95 px-4 backdrop-blur sm:px-6 lg:px-8"
        role="tablist"
        aria-label="Sections de la fiche jeu"
        ref={listRef}
      >
        <div className="flex gap-1">
          {tabs.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive(id)}
              aria-controls={`game-tab-panel-${id}`}
              id={`game-tab-${id}`}
              tabIndex={isActive(id) ? 0 : -1}
              onClick={() => select(id)}
              onKeyDown={onKey}
              className={cn(
                "relative px-3 py-3 font-medium text-sm transition-colors",
                isActive(id) ? "text-text" : "text-text-dim hover:text-text-muted",
              )}
            >
              {LABELS[id]}
              {isActive(id) ? (
                <span className="absolute right-3 bottom-0 left-3 h-0.5 rounded-full bg-gradient-to-r from-accent-from to-accent-to" />
              ) : null}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto mt-4 max-w-4xl px-4 sm:px-6 lg:px-8">
        {tabs.includes("games") ? (
          <div role="tabpanel" id="game-tab-panel-games" hidden={!isActive("games")}>
            {games}
          </div>
        ) : null}
        {tabs.includes("playlists") ? (
          <div role="tabpanel" id="game-tab-panel-playlists" hidden={!isActive("playlists")}>
            {playlists}
          </div>
        ) : null}
        <div role="tabpanel" id="game-tab-panel-about" hidden={!isActive("about")}>
          {about}
        </div>
        <div role="tabpanel" id="game-tab-panel-versions" hidden={!isActive("versions")}>
          {versions}
        </div>
      </div>
    </>
  );
}
