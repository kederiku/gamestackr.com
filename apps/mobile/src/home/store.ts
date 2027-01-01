/** La queue persiste dans AsyncStorage entre les ouvertures de l'app. Trois
 * rangées au démarrage limitent les requêtes simultanées sur réseau mobile. */
import { generateHomeRows, type HomeRow, type HomeSources } from "@gamestackr/utils";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type { HomeRow } from "@gamestackr/utils";

const INITIAL_VISIBLE = 3;
const LOAD_MORE_INCREMENT = 4;

interface HomeState {
  rowOrder: HomeRow[] | null;
  visibleCount: number;
  generate: (sources: HomeSources) => void;
  loadMore: () => void;
  reset: () => void;
  hasMore: () => boolean;
}

export const useHomeStore = create<HomeState>()(
  persist(
    (set, get) => ({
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
