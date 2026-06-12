/**
 * Store Zustand de la home mobile — queue de rows éditoriales, parité avec
 * `apps/web/src/home/store.ts` (mêmes 4 sources, même algo `generate`).
 *
 * Divergences mobiles volontaires :
 *   - persistance AsyncStorage (le store web est en mémoire) : la queue
 *     survit au kill de l'app → pas de re-shuffle à chaque ouverture ;
 *   - `INITIAL_VISIBLE` réduit à 3 (TTI sur cellulaire), `hasMore()` exposé
 *     pour le `onEndReached` de la FlatList.
 *
 * La row « Récemment ajoutés » ne vit PLUS dans le store : elle est rendue
 * en dur en tête de la home (stand-in du HomeHero web, qui la remplacera).
 */

import { shuffle } from "@gamestackr/utils";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type HomeRow =
  | { kind: "tag"; id: number; slug: string; title: string; key: string }
  | { kind: "genre"; id: number; slug: string; title: string; key: string }
  | { kind: "franchise"; id: number; slug: string; title: string; key: string }
  | {
      kind: "creator";
      slug: string;
      title: string;
      key: string;
      /** Nombre total de let's plays visibles du creator (annoté côté backend
       *  via `?min_playlists=...`). Affiché dans le header du rang plutôt que
       *  `playlists.length` (qui est cappé au sample random de l'endpoint). */
      playlistsCount: number | null;
    };

interface NamedSlugged {
  id: number;
  name: string;
  slug?: string;
  /** Compteur annoté côté backend. Permet de filtrer les catégories avec
   *  assez de jeux AVANT de générer une row + fetch. */
  games_count?: number;
}

interface CreatorSource {
  name: string;
  slug?: string;
  /** Compteur de let's plays visibles annoté côté backend. `null` si
   *  l'annotation manque côté payload — le rang fallback sur le sample. */
  playlists_count?: number | null;
}

/** Cadence d'insertion des rangs creator : 1 toutes les 5 rangées jeux
 *  (positions 5, 11, 17... dans la liste finale) — parité web. */
const CREATOR_ROW_EVERY = 5;

/** Seuil minimum de jeux pour qu'une row "Catégorie" soit générée. Sous ce
 *  seuil le carousel paraît squelettique. Synchronisé avec le
 *  `MIN_GAMES_PER_ROW` côté HomeRow (safety net après fetch). */
const MIN_GAMES_PER_ROW = 10;

// 3 rows initiales : à 8 on déclenchait 8 requêtes API parallèles au boot,
// plombant le TTI sur cellulaire. Le scroll déclenche loadMore (+4 à la fois)
// bien avant que l'utilisateur en ait besoin.
const INITIAL_VISIBLE = 3;
const LOAD_MORE_INCREMENT = 4;

/** Limites par type de source — parité web (cf. apps/web/src/home/store.ts) :
 *  ~50 rows max après dedup, dense mais pas exhaustif. */
const MAX_TAG_ROWS = 15;
const MAX_GENRE_ROWS = 15;
const MAX_FRANCHISE_ROWS = 25;

interface HomeState {
  rowOrder: HomeRow[] | null;
  visibleCount: number;
  generate: (sources: {
    tags: NamedSlugged[];
    genres: NamedSlugged[];
    franchises: NamedSlugged[];
    /** Creators éligibles (≥ 15 playlists visibles côté backend). Optionnel :
     *  si absent ou vide, aucun rang creator n'est inséré dans la queue. */
    creators?: CreatorSource[];
  }) => void;
  loadMore: () => void;
  reset: () => void;
  hasMore: () => boolean;
}

/** Filtre les items utilisables pour une row de home :
 *  - slug présent (sinon pas d'URL hub vers laquelle naviguer)
 *  - `games_count >= MIN_GAMES_PER_ROW` (évite les rows squelettiques)
 *  Le `games_count` peut être undefined si le backend n'a pas annoté —
 *  dans ce cas on laisse passer (HomeRow refait le check après fetch).
 */
function withSlugAndEnoughGames(items: NamedSlugged[]): Array<NamedSlugged & { slug: string }> {
  return items.filter(
    (it): it is NamedSlugged & { slug: string } =>
      typeof it.slug === "string" &&
      it.slug !== "" &&
      (it.games_count === undefined || it.games_count >= MIN_GAMES_PER_ROW),
  );
}

export const useHomeStore = create<HomeState>()(
  persist(
    (set, get) => ({
      rowOrder: null,
      visibleCount: INITIAL_VISIBLE,
      generate: ({ tags, genres, franchises, creators = [] }) => {
        // Échantillonne et shuffle chaque source séparément, puis mélange le
        // résultat final — même algo que le web.
        const tagRows: HomeRow[] = shuffle(withSlugAndEnoughGames(tags))
          .slice(0, MAX_TAG_ROWS)
          .map((t) => ({
            kind: "tag",
            id: t.id,
            slug: t.slug,
            title: t.name,
            key: `tag:${t.id}`,
          }));
        const genreRows: HomeRow[] = shuffle(withSlugAndEnoughGames(genres))
          .slice(0, MAX_GENRE_ROWS)
          .map((g) => ({
            kind: "genre",
            id: g.id,
            slug: g.slug,
            title: g.name,
            key: `genre:${g.id}`,
          }));
        const franchiseRows: HomeRow[] = shuffle(withSlugAndEnoughGames(franchises))
          .slice(0, MAX_FRANCHISE_ROWS)
          .map((f) => ({
            kind: "franchise",
            id: f.id,
            slug: f.slug,
            title: f.name,
            key: `franchise:${f.id}`,
          }));

        // Dedup par titre (lowercase) : "Action" peut exister à la fois dans
        // les tags ET les genres — sans dedup, 2 rows "Action" identiques
        // s'affichent côte à côte. Priorité au genre (plus éditorial) >
        // franchise > tag.
        const allRows = [...genreRows, ...franchiseRows, ...tagRows];
        const seenTitles = new Set<string>();
        const dedupedRows: HomeRow[] = [];
        for (const row of allRows) {
          const key = row.title.toLowerCase();
          if (seenTitles.has(key)) continue;
          seenTitles.add(key);
          dedupedRows.push(row);
        }
        const gameRows: HomeRow[] = shuffle(dedupedRows);

        // Interleave : insère un rang creator toutes les `CREATOR_ROW_EVERY`
        // positions. Creators shufflés pour casser l'ordre alpha de l'endpoint
        // backend. Si on a moins de creators que de slots → on insère ce qu'on
        // peut. Filtre les creators sans slug (sécurité TS).
        const creatorRows: HomeRow[] = shuffle(
          creators.filter((c): c is CreatorSource & { slug: string } => Boolean(c.slug)),
        ).map((c) => ({
          kind: "creator",
          slug: c.slug,
          title: c.name,
          key: `creator:${c.slug}`,
          playlistsCount: c.playlists_count ?? null,
        }));
        const rows: HomeRow[] = [];
        let creatorIdx = 0;
        for (let i = 0; i < gameRows.length; i++) {
          const gameRow = gameRows[i];
          if (!gameRow) continue;
          rows.push(gameRow);
          const placed = i + 1;
          if (placed % CREATOR_ROW_EVERY === 0 && creatorIdx < creatorRows.length) {
            const creatorRow = creatorRows[creatorIdx];
            if (creatorRow) rows.push(creatorRow);
            creatorIdx++;
          }
        }
        set({ rowOrder: rows, visibleCount: INITIAL_VISIBLE });
      },
      loadMore: () => {
        const { rowOrder, visibleCount } = get();
        if (!rowOrder) return;
        set({ visibleCount: Math.min(visibleCount + LOAD_MORE_INCREMENT, rowOrder.length) });
      },
      reset: () => set({ rowOrder: null, visibleCount: INITIAL_VISIBLE }),
      hasMore: () => {
        const { rowOrder, visibleCount } = get();
        return Boolean(rowOrder && visibleCount < rowOrder.length);
      },
    }),
    {
      name: "gamestackr.home",
      // v3 : la row "tag" stocke l'`id` au lieu du `slug`.
      // v4 : INITIAL_VISIBLE est passé de 8 à 3 (perf TTI).
      // v5 : parité web — kinds tag|genre|franchise|creator (slug RE-stocké
      // pour les titres cliquables vers les hubs), suppression du kind
      // "recent" (rendu en dur dans l'écran en attendant le HomeHero). On
      // reset l'ancien rowOrder : les rows v4 ({kind:"recent"} et tags sans
      // slug) ne matchent plus le type HomeRow.
      version: 5,
      migrate: (_persisted, version) => {
        if (version < 5) {
          return { rowOrder: null, visibleCount: INITIAL_VISIBLE };
        }
        return _persisted as Partial<HomeState>;
      },
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ rowOrder: state.rowOrder, visibleCount: state.visibleCount }),
    },
  ),
);
