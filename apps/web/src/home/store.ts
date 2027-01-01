/** La queue reste stable pendant la session. La pagination du web affiche
 * huit rangées au premier rendu, puis quatre de plus à chaque chargement. */
import { generateHomeRows, type HomeRow, type HomeSources } from "@gamestackr/utils";
import { create } from "zustand";

export type { HomeRow } from "@gamestackr/utils";

const INITIAL_VISIBLE = 8;
const LOAD_MORE_INCREMENT = 4;

interface HomeState {
  rowOrder: HomeRow[] | null;
  visibleCount: number;
  generate: (sources: HomeSources) => void;
  loadMore: () => void;
  reset: () => void;
}

export const useHomeStore = create<HomeState>((set, get) => ({
  rowOrder: null,
  visibleCount: INITIAL_VISIBLE,
  generate: (sources) =>
    set({ rowOrder: generateHomeRows(sources), visibleCount: INITIAL_VISIBLE }),
  loadMore: () => {
    const { rowOrder, visibleCount } = get();
    if (!rowOrder) return;
    set({ visibleCount: Math.min(visibleCount + LOAD_MORE_INCREMENT, rowOrder.length) });
  },
  reset: () => set({ rowOrder: null, visibleCount: INITIAL_VISIBLE }),
}));
