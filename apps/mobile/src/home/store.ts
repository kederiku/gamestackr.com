import { shuffle } from "@gamestackr/utils";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type HomeRow =
  | { kind: "recent"; key: "recent" }
  | { kind: "tag"; id: number; title: string; key: string };

interface TagLike {
  id: number;
  name: string;
}

// 3 rows initiales (1 "Récents" + 2 tags) : à 8 on déclenchait 8 requêtes API
// parallèles au boot, plombant le TTI sur cellulaire. Le scroll déclenche
// loadMore (+4 à la fois) bien avant que l'utilisateur en ait besoin.
const INITIAL_VISIBLE = 3;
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
      hasMore: () => {
        const { rowOrder, visibleCount } = get();
        return Boolean(rowOrder && visibleCount < rowOrder.length);
      },
    }),
    {
      name: "gamestackr.home",
      // v3 : la row "tag" stocke maintenant l'`id` au lieu du `slug` (filtres API
      // /v1/games/?tag={id}). On invalide l'ancien cache qui aurait des slugs.
      // v4 : INITIAL_VISIBLE est passé de 8 à 3 (perf TTI). On reset le
      // visibleCount persisté pour que les users existants bénéficient aussi du
      // gain de requêtes au boot.
      version: 4,
      migrate: (_persisted, version) => {
        if (version < 4) {
          return { rowOrder: null, visibleCount: INITIAL_VISIBLE };
        }
        return _persisted as Partial<HomeState>;
      },
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ rowOrder: state.rowOrder, visibleCount: state.visibleCount }),
    },
  ),
);
