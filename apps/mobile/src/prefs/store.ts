/**
 * Store Zustand des préférences d'affichage mobile — persistant.
 *
 * WHY : équivalent mobile de `apps/web/src/prefs/store.ts`
 *   (`useDisplayPrefsStore`) — fondation des chantiers de parité : toggle
 *   grille/liste du Browse, densité de la section « Versions » d'une fiche
 *   jeu, et lecture auto de l'épisode suivant. Une seule source de vérité
 *   persistée plutôt que des `useState` + AsyncStorage éparpillés par écran.
 * STRUCTURE :
 *   - `browseViewMode` / `setBrowseViewMode` — grille vs liste du catalogue.
 *   - `releasesDensity` / `setReleasesDensity` — densité « Détaillé /
 *     Compact » de la section Versions d'une fiche jeu.
 *   - `autoplayNext` / `setAutoplayNext` — enchaînement automatique de
 *     l'épisode suivant dans le lecteur (défaut activé, comme le web :
 *     comportement YouTube/Netflix attendu, désactivable).
 * CAPS : persisté sous `gamestackr.display-prefs` (JSON `{ state, version }`
 *   du middleware persist). La réhydratation AsyncStorage est asynchrone :
 *   le premier rendu utilise les défauts puis se met à jour — acceptable
 *   pour des préférences d'affichage non critiques.
 * DEPS : `zustand` + middleware `persist`, AsyncStorage.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

// Types locaux (pas des shapes API) : les composants consommateurs (toggle
// browse, ReleaseCard…) les importeront d'ici, miroir des types web.
export type BrowseViewMode = "grid" | "list";
export type ReleasesDensity = "comfortable" | "compact";

interface DisplayPrefsValues {
  browseViewMode: BrowseViewMode;
  releasesDensity: ReleasesDensity;
  autoplayNext: boolean;
}

interface DisplayPrefsState extends DisplayPrefsValues {
  setBrowseViewMode: (mode: BrowseViewMode) => void;
  setReleasesDensity: (density: ReleasesDensity) => void;
  setAutoplayNext: (enabled: boolean) => void;
}

// Défauts alignés sur le web (prefs/store.ts + useAutoplayNext).
const DEFAULTS: DisplayPrefsValues = {
  browseViewMode: "grid",
  releasesDensity: "comfortable",
  autoplayNext: true,
};

export const useDisplayPrefsStore = create<DisplayPrefsState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      setBrowseViewMode: (mode) => set({ browseViewMode: mode }),
      setReleasesDensity: (density) => set({ releasesDensity: density }),
      setAutoplayNext: (enabled) => set({ autoplayNext: enabled }),
    }),
    {
      name: "gamestackr.display-prefs",
      // v1 : format initial. Bumper la version (+ migrate) à tout changement
      // de shape persistée, cf. home/store.ts.
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        browseViewMode: state.browseViewMode,
        releasesDensity: state.releasesDensity,
        autoplayNext: state.autoplayNext,
      }),
    },
  ),
);
