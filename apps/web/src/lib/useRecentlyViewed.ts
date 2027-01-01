import type { components } from "@gamestackr/api-types";
import { useCallback } from "react";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { createPersistedList } from "@/lib/usePersistedList";

type Game = components["schemas"]["Game"];
type GameDetail = components["schemas"]["GameDetail"];
type Asset = components["schemas"]["Asset"];

/** Forme stockée dans localStorage pour chaque jeu vu récemment. Snapshot
 *  léger : pas de relations imbriquées (companies/releases/...), juste de
 *  quoi rendre une `<GameCard>` et naviguer. Évite d'avoir à re-fetcher
 *  les détails pour rendre la row "Vous regardiez". */
export interface RecentlyViewedGame {
  id: number;
  name: string;
  slug: string;
  assets: Asset[];
  /** ISO timestamp du moment où l'utilisateur a vu la fiche. Sert à filtrer
   *  les entrées trop anciennes (cf. RECENT_TTL_MS). */
  viewedAt: string;
}

const STORAGE_KEY = STORAGE_KEYS.recentlyViewed;
const MAX_ENTRIES = 10;
/** TTL : on n'expose pas les entrées vues il y a plus de 7 jours. La
 *  fraîcheur est importante pour ne pas montrer un jeu qu'on a regardé
 *  par hasard il y a 2 semaines. */
const RECENT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Validation métier des entrées parsées : shape attendu + TTL. Module-level
 *  (stabilité requise par `createPersistedList`). */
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

const useStoredGames = createPersistedList(STORAGE_KEY, sanitize);

/** Hook tracker de jeux vus récemment, persisté en localStorage. Utilisé
 *  par games.$slug.tsx (appel `add` au mount d'une fiche) et par browse.tsx
 *  (lecture pour afficher la row "Vous regardiez").
 *
 *  Le state initial est paresseux (lu une fois au mount). Cross-tab sync
 *  via `storage` event listener — si l'utilisateur ouvre 2 onglets, ils
 *  partagent leur historique (scaffolding partagé : `createPersistedList`).
 */
export function useRecentlyViewed() {
  const [items, setItems] = useStoredGames();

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

  const clear = useCallback(() => {
    setItems(() => []);
  }, [setItems]);

  return { items, add, clear };
}
