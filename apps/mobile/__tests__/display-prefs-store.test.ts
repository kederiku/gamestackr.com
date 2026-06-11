/**
 * Tests du store des préférences d'affichage (apps/mobile/src/prefs/store.ts).
 *
 * Couvre :
 *   (1) défauts alignés sur le web : grid / comfortable / autoplay activé.
 *   (2) chaque setter met à jour sa préférence (renderHook + act).
 *   (3) persistance AsyncStorage sous "gamestackr.display-prefs" au format
 *       persist `{ state, version }`, sans les setters (partialize).
 *   (4) réhydratation : un état persisté est restauré via persist.rehydrate().
 *
 * Le mock AsyncStorage (jest.setup.ts) est stateful : on le purge en
 * beforeEach APRÈS le reset du store — le middleware persist écrit à chaque
 * set, en inversant l'ordre la clé réapparaîtrait (pattern prefs.test.ts web).
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook } from "@testing-library/react-native";
import { useDisplayPrefsStore } from "@/prefs/store";

const STORAGE_KEY = "gamestackr.display-prefs";

const DEFAULTS = {
  browseViewMode: "grid",
  releasesDensity: "comfortable",
  autoplayNext: true,
} as const;

/** Lit l'état persisté sous la clé du store (format persist `{ state, version }`). */
async function readPersisted(): Promise<{
  state: Record<string, unknown>;
  version: number;
} | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  return JSON.parse(raw) as { state: Record<string, unknown>; version: number };
}

beforeEach(async () => {
  useDisplayPrefsStore.setState({ ...DEFAULTS });
  await AsyncStorage.clear();
});

describe("useDisplayPrefsStore", () => {
  it("expose les défauts du web (grid / comfortable / lecture auto activée)", () => {
    const { result } = renderHook(() => useDisplayPrefsStore());
    expect(result.current.browseViewMode).toBe("grid");
    expect(result.current.releasesDensity).toBe("comfortable");
    expect(result.current.autoplayNext).toBe(true);
  });

  // NB : les setters retournent la promesse d'écriture du middleware persist
  // (storage async) — toujours `await act(async …)`, jamais d'act synchrone
  // avec retour implicite (React le traiterait comme un act async non awaité).

  it("setBrowseViewMode bascule grille ↔ liste", async () => {
    const { result } = renderHook(() => useDisplayPrefsStore());
    await act(async () => {
      result.current.setBrowseViewMode("list");
    });
    expect(result.current.browseViewMode).toBe("list");
    await act(async () => {
      result.current.setBrowseViewMode("grid");
    });
    expect(result.current.browseViewMode).toBe("grid");
  });

  it("setReleasesDensity bascule comfortable ↔ compact", async () => {
    const { result } = renderHook(() => useDisplayPrefsStore());
    await act(async () => {
      result.current.setReleasesDensity("compact");
    });
    expect(result.current.releasesDensity).toBe("compact");
  });

  it("setAutoplayNext désactive puis réactive la lecture auto", async () => {
    const { result } = renderHook(() => useDisplayPrefsStore());
    await act(async () => {
      result.current.setAutoplayNext(false);
    });
    expect(result.current.autoplayNext).toBe(false);
    await act(async () => {
      result.current.setAutoplayNext(true);
    });
    expect(result.current.autoplayNext).toBe(true);
  });

  it("chaque setter persiste le snapshot complet sous la clé unique (sans les setters)", async () => {
    const { result } = renderHook(() => useDisplayPrefsStore());
    await act(async () => {
      result.current.setBrowseViewMode("list");
      result.current.setReleasesDensity("compact");
      result.current.setAutoplayNext(false);
    });

    const persisted = await readPersisted();
    expect(persisted).not.toBeNull();
    expect(persisted?.version).toBe(1);
    // partialize : valeurs uniquement, pas de fonctions sérialisées.
    expect(persisted?.state).toEqual({
      browseViewMode: "list",
      releasesDensity: "compact",
      autoplayNext: false,
    });
  });

  it("réhydrate l'état depuis AsyncStorage (persist.rehydrate)", async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: { browseViewMode: "list", releasesDensity: "compact", autoplayNext: false },
        version: 1,
      }),
    );

    await act(async () => {
      await useDisplayPrefsStore.persist.rehydrate();
    });

    const state = useDisplayPrefsStore.getState();
    expect(state.browseViewMode).toBe("list");
    expect(state.releasesDensity).toBe("compact");
    expect(state.autoplayNext).toBe(false);
  });

  it("réhydratation sans clé stockée → conserve les défauts", async () => {
    await act(async () => {
      await useDisplayPrefsStore.persist.rehydrate();
    });
    const state = useDisplayPrefsStore.getState();
    expect(state.browseViewMode).toBe("grid");
    expect(state.releasesDensity).toBe("comfortable");
    expect(state.autoplayNext).toBe(true);
  });
});
