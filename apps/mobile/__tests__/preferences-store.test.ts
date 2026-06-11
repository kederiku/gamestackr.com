/**
 * Tests du store de préférences persisté (apps/mobile/src/lib/preferences.ts).
 *
 * Couvre :
 *   (1) hydrate sans clé stockée → valeurs par défaut (haptics true, onboarding
 *       false, theme system) + hydrated=true.
 *   (2) hydrate avec JSON partiel → merge sur les défauts.
 *   (3) hydrate avec JSON corrompu → défauts SANS throw.
 *   (4) setOnboardingCompleted / setThemeMode / setHapticsEnabled → état mis
 *       à jour ET AsyncStorage.setItem appelé avec le snapshot complet sérialisé
 *       sous la clé "gamestackr.preferences.v1".
 *
 * Le mock AsyncStorage est centralisé dans jest.setup.ts (stateful, reset
 * automatique en beforeEach). On réinitialise également le store Zustand entre
 * chaque test (pattern identique à auth-storage.test.ts).
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { usePreferencesStore } from "@/lib/preferences";

const STORAGE_KEY = "gamestackr.preferences.v1";

/** Réinitialise le store aux valeurs par défaut avant chaque test. */
function resetStore() {
  usePreferencesStore.setState({
    hapticsEnabled: true,
    onboardingCompleted: false,
    themeMode: "system",
    hydrated: false,
  });
}

describe("usePreferencesStore", () => {
  beforeEach(() => {
    resetStore();
    // AsyncStorage est remis à zéro automatiquement par jest.setup.ts
    // via la factory @react-native-async-storage/async-storage/jest/async-storage-mock.
  });

  // ─── (1) hydrate sans clé stockée ─────────────────────────────────────────

  it("hydrate sans clé → défauts (haptics true, onboarding false, theme system) + hydrated=true", async () => {
    // AsyncStorage vide : getItem retourne null.
    await usePreferencesStore.getState().hydrate();
    const state = usePreferencesStore.getState();

    expect(state.hapticsEnabled).toBe(true);
    expect(state.onboardingCompleted).toBe(false);
    expect(state.themeMode).toBe("system");
    expect(state.hydrated).toBe(true);
  });

  // ─── (2) hydrate avec JSON partiel ────────────────────────────────────────

  it("hydrate avec JSON partiel → merge sur les défauts", async () => {
    // On stocke seulement onboardingCompleted, les autres champs doivent
    // rester à leur valeur par défaut.
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ onboardingCompleted: true }));

    await usePreferencesStore.getState().hydrate();
    const state = usePreferencesStore.getState();

    expect(state.onboardingCompleted).toBe(true);
    // Les champs non présents dans le JSON partial restent aux défauts.
    expect(state.hapticsEnabled).toBe(true);
    expect(state.themeMode).toBe("system");
    expect(state.hydrated).toBe(true);
  });

  // ─── (3) hydrate avec JSON corrompu ───────────────────────────────────────

  it("hydrate avec JSON corrompu → défauts SANS throw", async () => {
    // Injecter une valeur non-parseable dans AsyncStorage.
    await AsyncStorage.setItem(STORAGE_KEY, "not-json");

    // Ne doit pas lever d'exception.
    await expect(usePreferencesStore.getState().hydrate()).resolves.toBeUndefined();

    const state = usePreferencesStore.getState();
    expect(state.hapticsEnabled).toBe(true);
    expect(state.onboardingCompleted).toBe(false);
    expect(state.themeMode).toBe("system");
    expect(state.hydrated).toBe(true);
  });

  // ─── (4) Setters → état + AsyncStorage ────────────────────────────────────
  // Note : jest.spyOn accumule les appels de tous les tests précédents. On
  // efface le compteur avant chaque action via mockClear() pour ne compter
  // que l'appel produit par le setter.

  it("setOnboardingCompleted → état mis à jour + setItem avec snapshot complet", async () => {
    const setItemSpy = jest.spyOn(AsyncStorage, "setItem");
    setItemSpy.mockClear();

    await usePreferencesStore.getState().setOnboardingCompleted(true);

    expect(usePreferencesStore.getState().onboardingCompleted).toBe(true);

    // Vérifier l'appel à setItem avec la clé et un snapshot complet des 3 champs.
    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(setItemSpy).toHaveBeenCalledWith(
      STORAGE_KEY,
      JSON.stringify({ hapticsEnabled: true, onboardingCompleted: true, themeMode: "system" }),
    );
  });

  it("setThemeMode → état mis à jour + setItem avec snapshot complet", async () => {
    const setItemSpy = jest.spyOn(AsyncStorage, "setItem");
    setItemSpy.mockClear();

    await usePreferencesStore.getState().setThemeMode("dark");

    expect(usePreferencesStore.getState().themeMode).toBe("dark");

    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(setItemSpy).toHaveBeenCalledWith(
      STORAGE_KEY,
      JSON.stringify({ hapticsEnabled: true, onboardingCompleted: false, themeMode: "dark" }),
    );
  });

  it("setHapticsEnabled → état mis à jour + setItem avec snapshot complet", async () => {
    const setItemSpy = jest.spyOn(AsyncStorage, "setItem");
    setItemSpy.mockClear();

    await usePreferencesStore.getState().setHapticsEnabled(false);

    expect(usePreferencesStore.getState().hapticsEnabled).toBe(false);

    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(setItemSpy).toHaveBeenCalledWith(
      STORAGE_KEY,
      JSON.stringify({ hapticsEnabled: false, onboardingCompleted: false, themeMode: "system" }),
    );
  });
});
