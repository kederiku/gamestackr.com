import { create } from "zustand";
import { shuffle } from "@/lib/shuffle";

export type HomeRow =
  | { kind: "tag"; id: number; slug: string; title: string; key: string }
  | { kind: "genre"; id: number; slug: string; title: string; key: string }
  | { kind: "franchise"; id: number; slug: string; title: string; key: string };

interface NamedSlugged {
  id: number;
  name: string;
  slug?: string;
}

const INITIAL_VISIBLE = 8;
const LOAD_MORE_INCREMENT = 4;
/** Limites par type de source — évite de saturer la queue avec uniquement
 *  des tags. Mélange tags/genres/franchises pour la variété éditoriale. */
const MAX_TAG_ROWS = 8;
const MAX_GENRE_ROWS = 6;
const MAX_FRANCHISE_ROWS = 5;

interface HomeState {
  rowOrder: HomeRow[] | null;
  visibleCount: number;
  generate: (sources: {
    tags: NamedSlugged[];
    genres: NamedSlugged[];
    franchises: NamedSlugged[];
  }) => void;
  loadMore: () => void;
  reset: () => void;
}

/** Filtre les items sans slug (forme `?`) — sans slug, on ne peut pas
 *  construire l'URL hub de destination, donc on les ignore pour la home. */
function withSlug(items: NamedSlugged[]): Array<NamedSlugged & { slug: string }> {
  return items.filter(
    (it): it is NamedSlugged & { slug: string } => typeof it.slug === "string" && it.slug !== "",
  );
}

export const useHomeStore = create<HomeState>((set, get) => ({
  rowOrder: null,
  visibleCount: INITIAL_VISIBLE,
  generate: ({ tags, genres, franchises }) => {
    // Échantillonne et shuffle chaque source séparément, puis mélange le
    // résultat final. Le row "Récents" reste toujours en 1er pour servir
    // d'ancrage éditorial à l'utilisateur.
    const tagRows: HomeRow[] = shuffle(withSlug(tags))
      .slice(0, MAX_TAG_ROWS)
      .map((t) => ({
        kind: "tag",
        id: t.id,
        slug: t.slug,
        title: t.name,
        key: `tag:${t.id}`,
      }));
    const genreRows: HomeRow[] = shuffle(withSlug(genres))
      .slice(0, MAX_GENRE_ROWS)
      .map((g) => ({
        kind: "genre",
        id: g.id,
        slug: g.slug,
        title: g.name,
        key: `genre:${g.id}`,
      }));
    const franchiseRows: HomeRow[] = shuffle(withSlug(franchises))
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
    const rows: HomeRow[] = shuffle([...tagRows, ...genreRows, ...franchiseRows]);
    set({ rowOrder: rows, visibleCount: INITIAL_VISIBLE });
  },
  loadMore: () => {
    const { rowOrder, visibleCount } = get();
    if (!rowOrder) return;
    set({ visibleCount: Math.min(visibleCount + LOAD_MORE_INCREMENT, rowOrder.length) });
  },
  reset: () => set({ rowOrder: null, visibleCount: INITIAL_VISIBLE }),
}));
