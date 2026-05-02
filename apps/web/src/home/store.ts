import { create } from "zustand";
import { shuffle } from "@/lib/shuffle";

export type HomeRow =
  | { kind: "recent"; key: "recent" }
  | { kind: "tag"; id: number; title: string; key: string };

interface TagLike {
  id: number;
  name: string;
}

const INITIAL_VISIBLE = 8;
const LOAD_MORE_INCREMENT = 4;

interface HomeState {
  rowOrder: HomeRow[] | null;
  visibleCount: number;
  generate: (tags: TagLike[]) => void;
  loadMore: () => void;
  reset: () => void;
}

export const useHomeStore = create<HomeState>((set, get) => ({
  rowOrder: null,
  visibleCount: INITIAL_VISIBLE,
  generate: (tags) => {
    const shuffled = shuffle(tags);
    const rows: HomeRow[] = [
      { kind: "recent", key: "recent" },
      ...shuffled.map(
        (t): HomeRow => ({
          kind: "tag",
          id: t.id,
          title: t.name,
          key: `tag:${t.id}`,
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
