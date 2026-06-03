import type { components } from "@gamestackr/api-types";
import { useCallback, useEffect, useState } from "react";
import { STORAGE_KEYS } from "@/lib/storageKeys";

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

function readStorage(): RecentlyViewedGame[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    // Filtre minimal : on garde uniquement les entrées qui ont le shape
    // attendu, et qui ne sont pas trop anciennes. Tolère un payload
    // partiellement corrompu (localStorage est user-mutable).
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
  } catch {
    return [];
  }
}

function writeStorage(items: RecentlyViewedGame[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // localStorage peut être plein ou désactivé (mode privé Safari).
    // On échoue silencieusement — ce n'est pas critique.
  }
}

/** Hook tracker de jeux vus récemment, persisté en localStorage. Utilisé
 *  par games.$slug.tsx (appel `add` au mount d'une fiche) et par browse.tsx
 *  (lecture pour afficher la row "Vous regardiez").
 *
 *  Le state initial est paresseux (lu une fois au mount). Cross-tab sync
 *  via `storage` event listener — si l'utilisateur ouvre 2 onglets, ils
 *  partagent leur historique.
 */
export function useRecentlyViewed() {
  const [items, setItems] = useState<RecentlyViewedGame[]>(() => readStorage());

  // Cross-tab sync : écouter les changements du localStorage depuis d'autres
  // onglets. Sans ça, l'onglet B garderait une vue stale jusqu'au reload.
  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setItems(readStorage());
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const add = useCallback((game: Game | GameDetail) => {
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
      const next = [entry, ...filtered].slice(0, MAX_ENTRIES);
      writeStorage(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    writeStorage([]);
    setItems([]);
  }, []);

  return { items, add, clear };
}
