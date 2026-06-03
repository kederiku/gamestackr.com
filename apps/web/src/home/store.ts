/**
 * Store Zustand de la home — queue de rows éditoriales (tag/genre/franchise).
 *
 * WHY : la home affiche une longue liste de carousels filtrés. Génération
 *   randomisée à chaque visite pour la diversité éditoriale (Netflix-like).
 *   Store global plutôt que state local : la queue doit survivre aux re-renders
 *   du HomeRoute et persister tant que la session vit (sinon scroll → re-shuffle
 *   = nouveau ordre, perte de repère utilisateur).
 * STRUCTURE :
 *   - `rowOrder: HomeRow[] | null` — queue figée après `generate()`. `null`
 *     pendant le loading initial (avant que tags + genres + franchises soient chargés).
 *   - `visibleCount: number` — pagination interne (infinite scroll côté UI).
 *     Commence à `INITIAL_VISIBLE` (8), incrémente par `LOAD_MORE_INCREMENT` (4).
 *   - `generate({tags, genres, franchises})` : filtre slug + count, shuffle
 *     par type, dedup par titre (priorité genre > franchise > tag), shuffle final.
 *   - `loadMore()` : avance `visibleCount` jusqu'à `rowOrder.length`.
 *   - `reset()` : remet `rowOrder` à null (utile pour les tests).
 * CAPS : 15 tags + 15 genres + 25 franchises = ~50 rows max après dedup —
 *   dense mais pas exhaustif (chaque row = 1 fetch quand viewport-enter).
 * DEPS : `shuffle` (lib/), API types via `NamedSlugged` interface locale.
 */

import { shuffle } from "@gamestackr/utils";
import { create } from "zustand";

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
       *  `playlists.length` (qui est cappé à `limit=15` du sample random). */
      playlistsCount: number | null;
    };

interface NamedSlugged {
  id: number;
  name: string;
  slug?: string;
  /** Compteur annoté côté backend (cf. `_TaxonomyViewSet.get_queryset`).
   *  Permet à la home de filtrer les catégories avec assez de jeux
   *  AVANT de générer une row + fetch. Toujours présent en list
   *  depuis le commit qui ajoute l'annotation sur l'action `list`. */
  games_count?: number;
}

interface CreatorSource {
  name: string;
  slug?: string;
  /** Compteur de let's plays visibles annoté côté backend (cf.
   *  `CreatorViewSet.get_queryset` action `list` annotation). `null` si
   *  l'annotation manque côté payload — le rang fallback sur "—". */
  playlists_count?: number | null;
}

/** Cadence d'insertion des rangs creator dans le flux éditorial : 1 toutes
 *  les 5 rangées jeux (positions 5, 11, 17... dans la liste finale après
 *  insertion). Trade-off lisibilité vs visibilité — ajustable. */
const CREATOR_ROW_EVERY = 5;

/** Seuil minimum de jeux pour qu'une row "Catégorie" soit générée.
 *  Sous ce seuil le carousel paraît squelettique (2-3 covers + beaucoup
 *  de vide visuel) — pas digne d'une row éditoriale. Synchronisé avec
 *  le `MIN_GAMES_PER_ROW` côté HomeRow (safety net).  */
const MIN_GAMES_PER_ROW = 10;

const INITIAL_VISIBLE = 8;
const LOAD_MORE_INCREMENT = 4;
/** Limites par type de source. Cap haut pour éviter de monter 100+
 *  carousels (chacun = 1 fetch quand viewport-enter, même lazy ça
 *  pollue le réseau). Avec un catalogue qui a aujourd'hui 33 tags +
 *  28 genres + 94 franchises (155 rows potentielles), ces limites
 *  laissent ~50 rows max après dedup → Netflix-like dense mais
 *  pas exhaustif. La queue est shuffled à chaque visite → variété
 *  éditoriale entre sessions. */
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
     *  si absent ou vide, aucun rang creator n'est inséré dans la queue
     *  (utile pour les tests qui ne s'intéressent qu'aux rangs jeux). */
    creators?: CreatorSource[];
  }) => void;
  loadMore: () => void;
  reset: () => void;
}

/** Filtre les items utilisables pour une row de home :
 *  - slug présent (sinon pas d'URL hub vers laquelle naviguer)
 *  - `games_count >= MIN_GAMES_PER_ROW` (évite les rows squelettiques)
 *  Le `games_count` peut être undefined si le backend n'a pas annoté
 *  (cache stale ou mobile sur une vieille version) — dans ce cas on
 *  laisse passer (HomeRow refait le check après fetch).
 */
function withSlugAndEnoughGames(items: NamedSlugged[]): Array<NamedSlugged & { slug: string }> {
  return items.filter(
    (it): it is NamedSlugged & { slug: string } =>
      typeof it.slug === "string" &&
      it.slug !== "" &&
      (it.games_count === undefined || it.games_count >= MIN_GAMES_PER_ROW),
  );
}

export const useHomeStore = create<HomeState>((set, get) => ({
  rowOrder: null,
  visibleCount: INITIAL_VISIBLE,
  generate: ({ tags, genres, franchises, creators = [] }) => {
    // Échantillonne et shuffle chaque source séparément, puis mélange le
    // résultat final. Le row "Récents" reste toujours en 1er pour servir
    // d'ancrage éditorial à l'utilisateur.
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

    // Plus de "recent" en 1er row : les jeux récents sont désormais mis en
    // avant dans le HomeHero (carousel auto-slide top-of-page). Pas de
    // doublonnage.
    // Dedup par titre (lowercase) : "Action" peut exister à la fois dans
    // les tags ET les genres (mêmes labels conceptuels) — sans dedup,
    // 2 rows "Action" identiques s'affichent côte à côte. Priorité au
    // genre (plus éditorial) > franchise > tag.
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
    // backend → variété éditoriale entre sessions. Si on a moins de creators
    // que de slots → on insère ce qu'on peut, le reste de la queue est
    // 100% gameRows. Filtre les creators sans slug (sécurité TS).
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
}));
