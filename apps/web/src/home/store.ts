import { create } from "zustand";
import { shuffle } from "@/lib/shuffle";

export type HomeRow =
  | { kind: "recent"; key: "recent" }
  | { kind: "genre"; slug: string; title: string; key: string };

interface GenreLike {
  slug: string;
  name: string;
}

const INITIAL_VISIBLE = 8;
const LOAD_MORE_INCREMENT = 4;

interface HomeState {
  rowOrder: HomeRow[] | null;
  visibleCount: number;
  generate: (genres: GenreLike[]) => void;
  loadMore: () => void;
  reset: () => void;
}

export const useHomeStore = create<HomeState>((set, get) => ({
  rowOrder: null,
  visibleCount: INITIAL_VISIBLE,
  generate: (genres) => {
    const shuffled = shuffle(genres);
    const rows: HomeRow[] = [
      { kind: "recent", key: "recent" },
      ...shuffled.map(
        (g): HomeRow => ({
          kind: "genre",
          slug: g.slug,
          title: g.name,
          key: `genre:${g.slug}`,
        }),
      ),
    ];
    set({ rowOrder: rows, visibleCount: INITIAL_VISIBLE });
  },
  loadMore: () => {
    const { rowOrder, visibleCount } = get();
    if (!rowOrder) return;
    set({ visibleCount: Math.min(visibleCount + LOAD_MORE_INCREMENT, rowOrder.length) });
  },
  reset: () => set({ rowOrder: null, visibleCount: INITIAL_VISIBLE }),
}));
