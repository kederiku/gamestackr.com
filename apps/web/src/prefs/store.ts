/**
 * Store Zustand des préférences d'affichage — persistant.
 *
 * WHY : viewMode du Browse, viewMode des fiches studio, densité de la section
 *   « Versions » et accordion méta mobile étaient persistés à la main (4×
 *   `useState(init localStorage)` + `useEffect(setItem)` + double try/catch)
 *   hors de la convention du repo (Zustand + middleware `persist`, cf.
 *   `consent/store.ts`). Regroupés ici : une seule source de vérité, des
 *   selectors ciblés, et la garde mode privé Safari centralisée.
 * STRUCTURE :
 *   - `browseViewMode` / `setBrowseViewMode` — grille vs liste du catalogue.
 *   - `studioGamesViewMode` / `setStudioGamesViewMode` — grille vs liste des
 *     jeux d'une fiche studio (global, toutes fiches).
 *   - `gameDetailVersionsDensity` / `setGameDetailVersionsDensity` — densité
 *     « Détaillé / Compact » de la section Versions d'une fiche jeu.
 *   - `gameDetailMetaExpanded` / `setGameDetailMetaExpanded` — accordion méta
 *     mobile ouvert/fermé (l'utilisateur curieux reste curieux).
 * CAPS : persisté sous `gamestackr.display-prefs` (JSON `{ state, version }`).
 *   MIGRATION : les anciennes clés RAW (`gamestackr.browse.view-mode`…) sont
 *   absorbées comme valeurs initiales au premier chargement puis supprimées
 *   (`migrateLegacyDisplayPrefs`, exécutée avant la création du store).
 * DEPS : `zustand` + middleware `persist`, `STORAGE_KEYS` (lib).
 */

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { BrowseViewMode } from "@/components/browse/ViewModeToggle";
import type { ReleaseDensity } from "@/components/game-detail/ReleaseCard";
import { STORAGE_KEYS } from "@/lib/storageKeys";

interface DisplayPrefsValues {
  browseViewMode: BrowseViewMode;
  studioGamesViewMode: BrowseViewMode;
  gameDetailVersionsDensity: ReleaseDensity;
  gameDetailMetaExpanded: boolean;
}

interface DisplayPrefsState extends DisplayPrefsValues {
  setBrowseViewMode: (mode: BrowseViewMode) => void;
  setStudioGamesViewMode: (mode: BrowseViewMode) => void;
  setGameDetailVersionsDensity: (density: ReleaseDensity) => void;
  setGameDetailMetaExpanded: (expanded: boolean) => void;
}

const DEFAULTS: DisplayPrefsValues = {
  browseViewMode: "grid",
  studioGamesViewMode: "grid",
  gameDetailVersionsDensity: "comfortable",
  gameDetailMetaExpanded: false,
};

/** Anciennes clés RAW → décodage vers la valeur typée du store. Même
 *  validation que les anciens inits : toute valeur inattendue retombe sur le
 *  défaut (localStorage est user-mutable). */
const LEGACY_DECODERS: {
  [K in keyof DisplayPrefsValues]: { key: string; decode: (raw: string) => DisplayPrefsValues[K] };
} = {
  browseViewMode: {
    key: STORAGE_KEYS.browseViewMode,
    decode: (raw) => (raw === "list" ? "list" : "grid"),
  },
  studioGamesViewMode: {
    key: STORAGE_KEYS.studioGamesViewMode,
    decode: (raw) => (raw === "list" ? "list" : "grid"),
  },
  gameDetailVersionsDensity: {
    key: STORAGE_KEYS.gameDetailVersionsDensity,
    decode: (raw) => (raw === "compact" ? "compact" : "comfortable"),
  },
  gameDetailMetaExpanded: {
    key: STORAGE_KEYS.gameDetailMetaExpanded,
    decode: (raw) => raw === "true",
  },
};

/**
 * Migration douce des anciennes clés RAW vers le format persist.
 *
 * Au premier chargement après déploiement : si le nouveau store n'existe pas
 * encore en storage et qu'au moins une ancienne clé est présente, on écrit le
 * JSON `{ state, version }` (format du middleware persist) avec les valeurs
 * absorbées, puis on supprime les anciennes clés. Si le nouveau store existe
 * déjà, il est la source de vérité — on se contente de nettoyer le legacy.
 * Idempotente, try/catch global (mode privé Safari → no-op, le store
 * retombera sur les défauts). Exportée pour les tests.
 */
export function migrateLegacyDisplayPrefs(): void {
  if (typeof window === "undefined") return;
  try {
    const alreadyMigrated = window.localStorage.getItem(STORAGE_KEYS.displayPrefs) != null;
    if (!alreadyMigrated) {
      const absorbed: Partial<DisplayPrefsValues> = {};
      for (const prop of Object.keys(LEGACY_DECODERS) as (keyof DisplayPrefsValues)[]) {
        const raw = window.localStorage.getItem(LEGACY_DECODERS[prop].key);
        if (raw == null) continue;
        // Assignation par clé homogène (le decode retourne le type de `prop`).
        (absorbed as Record<string, unknown>)[prop] = LEGACY_DECODERS[prop].decode(raw);
      }
      if (Object.keys(absorbed).length > 0) {
        window.localStorage.setItem(
          STORAGE_KEYS.displayPrefs,
          JSON.stringify({ state: { ...DEFAULTS, ...absorbed }, version: 0 }),
        );
      }
    }
    for (const prop of Object.keys(LEGACY_DECODERS) as (keyof DisplayPrefsValues)[]) {
      window.localStorage.removeItem(LEGACY_DECODERS[prop].key);
    }
  } catch {
    // localStorage indisponible — préférences d'affichage non critiques,
    // on repart des défauts sans bloquer.
  }
}

/** Storage localStorage gardé : toute opération peut throw en mode privé
 *  Safari (QuotaExceededError) — on dégrade silencieusement (préférence
 *  d'affichage = perte acceptable). */
const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, value);
    } catch {
      // Pas de persistance possible — on continue en mémoire.
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      // idem.
    }
  },
};

// Absorbe les anciennes clés AVANT la création du store : la réhydratation
// persist (synchrone avec localStorage) lit alors le résultat migré.
migrateLegacyDisplayPrefs();

export const useDisplayPrefsStore = create<DisplayPrefsState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      setBrowseViewMode: (mode) => set({ browseViewMode: mode }),
      setStudioGamesViewMode: (mode) => set({ studioGamesViewMode: mode }),
      setGameDetailVersionsDensity: (density) => set({ gameDetailVersionsDensity: density }),
      setGameDetailMetaExpanded: (expanded) => set({ gameDetailMetaExpanded: expanded }),
    }),
    {
      name: STORAGE_KEYS.displayPrefs,
      storage: createJSONStorage(() => safeLocalStorage),
    },
  ),
);
