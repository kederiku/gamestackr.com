import type { components } from "@gamestackr/api-types";
import { useCallback, useEffect } from "react";
import { createPersistedListStore } from "@/lib/persistedListStore";

type Game = components["schemas"]["Game"];
type GameDetail = components["schemas"]["GameDetail"];
type Asset = components["schemas"]["Asset"];

/** Forme stockée dans AsyncStorage pour chaque jeu vu récemment. Snapshot
 *  léger : pas de relations imbriquées (companies/releases/...), juste de
 *  quoi rendre une `<GameCard>` et naviguer — même shape que le web
 *  (`apps/web/src/lib/useRecentlyViewed.ts`). */
export interface RecentlyViewedGame {
  id: number;
  name: string;
  slug: string;
  assets: Asset[];
  /** ISO timestamp du moment où l'utilisateur a vu la fiche. Sert à filtrer
   *  les entrées trop anciennes (cf. RECENT_TTL_MS). */
  viewedAt: string;
}

// Clé alignée sur la clé localStorage web (`STORAGE_KEYS.recentlyViewed`) —
// namespace AsyncStorage propre à l'app, pas de collision possible.
const STORAGE_KEY = "gamestackr.recently-viewed";
const MAX_ENTRIES = 10;
/** TTL : on n'expose pas les entrées vues il y a plus de 7 jours. La
 *  fraîcheur est importante pour ne pas montrer un jeu qu'on a regardé
 *  par hasard il y a 2 semaines. */
const RECENT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Validation métier des entrées parsées : shape attendu + TTL. Module-level
 *  (stabilité requise par `createPersistedListStore`). Mêmes règles que le web. */
function sanitize(parsed: unknown[]): RecentlyViewedGame[] {
  const now = Date.now();
  return parsed.filter((it): it is RecentlyViewedGame => {
    return (
      typeof it === "object" &&
      it !== null &&
      typeof (it as RecentlyViewedGame).slug === "string" &&
      typeof (it as RecentlyViewedGame).name === "string" &&
      typeof (it as RecentlyViewedGame).viewedAt === "string" &&
      now - new Date((it as RecentlyViewedGame).viewedAt).getTime() < RECENT_TTL_MS
    );
  });
}

/** Store module-level : exporté pour les tests (reset d'état) et un éventuel
 *  accès hors React. Passer par le hook `useRecentlyViewed` en usage normal. */
export const useRecentlyViewedStore = createPersistedListStore<RecentlyViewedGame>(
  STORAGE_KEY,
  sanitize,
);

/** Hook tracker de jeux vus récemment, persisté en AsyncStorage — parité avec
 *  le hook web du même nom (max 10, TTL 7 jours, dédup par slug avec remontée
 *  en tête). Destiné à être alimenté au mount d'une fiche jeu (`add`) et lu
 *  par une future row « Vous regardiez » (Home / Browse).
 *
 *  `hydrated` (spécifique mobile, AsyncStorage est asynchrone) permet à l'UI
 *  de distinguer « pas encore lu » de « historique vide ».
 */
export function useRecentlyViewed() {
  const items = useRecentlyViewedStore((s) => s.items);
  const hydrated = useRecentlyViewedStore((s) => s.hydrated);
  const setItems = useRecentlyViewedStore((s) => s.setItems);
  const hydrate = useRecentlyViewedStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const add = useCallback(
    (game: Game | GameDetail) => {
      if (!game.slug) return;
      const slug = game.slug;
      const entry: RecentlyViewedGame = {
        id: game.id,
        name: game.name,
        slug,
        assets: [...(game.assets ?? [])],
        viewedAt: new Date().toISOString(),
      };
      setItems((current) => {
        // Si déjà présent : on supprime l'ancien pour le remettre en tête.
        // Sinon on insère en tête. Toujours capé à MAX_ENTRIES.
        const filtered = current.filter((it) => it.slug !== slug);
        return [entry, ...filtered].slice(0, MAX_ENTRIES);
      });
    },
    [setItems],
  );

  const remove = useCallback(
    (slug: string) => {
      setItems((current) => current.filter((it) => it.slug !== slug));
    },
    [setItems],
  );

  const clear = useCallback(() => {
    setItems(() => []);
  }, [setItems]);

  return { items, add, remove, clear, hydrated };
}
