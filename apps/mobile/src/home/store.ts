import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { shuffle } from "@/lib/shuffle";

export type HomeRow =
  | { kind: "recent"; key: "recent" }
  | { kind: "tag"; slug: string; title: string; key: string };

interface TagLike {
  slug: string;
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
  hasMore: () => boolean;
}

export const useHomeStore = create<HomeState>()(
  persist(
    (set, get) => ({
      rowOrder: null,
      visibleCount: INITIAL_VISIBLE,
      generate: (tags) => {
        const shuffled = shuffle(tags);
        const rows: HomeRow[] = [
          { kind: "recent", key: "recent" },
          ...shuffled.map(
            (t): HomeRow => ({
              kind: "tag",
              slug: t.slug,
              title: t.name,
              key: `tag:${t.slug}`,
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
      hasMore: () => {
        const { rowOrder, visibleCount } = get();
        return Boolean(rowOrder && visibleCount < rowOrder.length);
      },
    }),
    {
      name: "gamestackr.home",
      // v2 : invalide l'ancien cache qui contenait `HomeRow.kind: "genre"`.
      // Pas de bump du `name` (sinon l'ancienne entrée v1 reste orpheline
      // dans AsyncStorage à jamais) — `version` + `migrate` fait le job proprement.
      version: 2,
      migrate: (_persisted, version) => {
        if (version < 2) {
          return { rowOrder: null, visibleCount: INITIAL_VISIBLE };
        }
        return _persisted as Partial<HomeState>;
      },
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ rowOrder: state.rowOrder, visibleCount: state.visibleCount }),
    },
  ),
);
