/**
 * Tests du hook useMigrateLocalFavoritesOnLogin
 * (apps/mobile/src/favorites/useMigrateLocalFavoritesOnLogin.ts).
 *
 * Au passage anonyme → connecté : lit les favoris AsyncStorage, pousse le
 * payload bulk `{type, id}[]` (cibles invalides ignorées), et purge le local
 * au succès. 1 run max par session, pas de retry sur payload vide / corrompu.
 * Comportement aligné sur le hook web `useMigrateLocalFavoritesOnLogin`.
 *
 * api.useBulkUpsertFavorites et le store auth sont stubés ; AsyncStorage est
 * le mock stateful global (jest.setup.ts).
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { FAVORITES_STORAGE_KEY, useLocalFavoritesStore } from "@/favorites/localFavorites";
import { useMigrateLocalFavoritesOnLogin } from "@/favorites/useMigrateLocalFavoritesOnLogin";

// ─── Stubs ───────────────────────────────────────────────────────────────────

const mockBulkUpsert = jest.fn();
jest.mock("@/api/queries", () => ({
  api: {
    useBulkUpsertFavorites: () => ({ mutate: mockBulkUpsert }),
  },
}));

let mockAuthStatus = "unauthenticated";
jest.mock("@/auth/store", () => ({
  // biome-ignore lint/suspicious/noExplicitAny: sélecteur zustand stubbé
  useAuthStore: (selector: any) => selector({ status: mockAuthStatus }),
}));

// ─── Fixtures ────────────────────────────────────────────────────────────────

/** Entrées stockées : le payload bulk ne lit que `type` + `targetId`. */
const storedEntries = [
  { type: "game", targetId: 1, addedAt: "", serverId: null, game: {}, video: null },
  { type: "video", targetId: 2, addedAt: "", serverId: null, game: null, video: {} },
  // Invalides : ignorées par toPayload (legacy / corrompues).
  { type: "game", targetId: 0 },
  { type: "playlist", targetId: 3 },
  "junk",
  null,
];

/** Laisse l'effet asynchrone (lecture AsyncStorage) se résoudre. */
async function flushAsync() {
  await act(async () => {
    await Promise.resolve();
  });
}

describe("useMigrateLocalFavoritesOnLogin", () => {
  beforeEach(async () => {
    mockAuthStatus = "unauthenticated";
    mockBulkUpsert.mockReset();
    await AsyncStorage.clear();
    useLocalFavoritesStore.setState({ items: [], hydrated: false });
  });

  it("anonyme : aucune migration", async () => {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(storedEntries));

    renderHook(() => useMigrateLocalFavoritesOnLogin());
    await flushAsync();

    expect(mockBulkUpsert).not.toHaveBeenCalled();
  });

  it("transition vers connecté : bulk POST avec les cibles valides uniquement", async () => {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(storedEntries));

    const { rerender } = renderHook(() => useMigrateLocalFavoritesOnLogin());
    await flushAsync();
    expect(mockBulkUpsert).not.toHaveBeenCalled();

    // Login : status passe à authenticated → la migration se déclenche.
    mockAuthStatus = "authenticated";
    rerender({});

    await waitFor(() => expect(mockBulkUpsert).toHaveBeenCalledTimes(1));
    expect(mockBulkUpsert).toHaveBeenCalledWith(
      [
        { type: "game", id: 1 },
        { type: "video", id: 2 },
      ],
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it("déjà connecté au boot : la migration tourne aussi (retry d'un échec passé)", async () => {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(storedEntries));
    mockAuthStatus = "authenticated";

    renderHook(() => useMigrateLocalFavoritesOnLogin());

    await waitFor(() => expect(mockBulkUpsert).toHaveBeenCalledTimes(1));
  });

  it("une seule fois par session : pas de re-run sur re-render ni re-login", async () => {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(storedEntries));
    mockAuthStatus = "authenticated";

    const { rerender } = renderHook(() => useMigrateLocalFavoritesOnLogin());
    await waitFor(() => expect(mockBulkUpsert).toHaveBeenCalledTimes(1));

    rerender({});
    await flushAsync();

    // Logout puis re-login dans la même session : ranRef bloque (même
    // comportement que le web — nouvelle tentative au prochain démarrage).
    mockAuthStatus = "unauthenticated";
    rerender({});
    mockAuthStatus = "authenticated";
    rerender({});
    await flushAsync();

    expect(mockBulkUpsert).toHaveBeenCalledTimes(1);
  });

  it("purge le local au succès du bulk (storage + store mémoire)", async () => {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(storedEntries));
    useLocalFavoritesStore.setState({
      items: [{ type: "game", targetId: 1 } as never],
      hydrated: true,
    });
    mockAuthStatus = "authenticated";

    renderHook(() => useMigrateLocalFavoritesOnLogin());
    await waitFor(() => expect(mockBulkUpsert).toHaveBeenCalledTimes(1));

    // Simule le succès serveur : le hook purge le local.
    const options = mockBulkUpsert.mock.calls[0][1] as { onSuccess: () => void };
    act(() => options.onSuccess());

    expect(useLocalFavoritesStore.getState().items).toEqual([]);
    await waitFor(async () => {
      expect(await AsyncStorage.getItem(FAVORITES_STORAGE_KEY)).toBeNull();
    });
  });

  it("storage vide : pas d'appel bulk", async () => {
    mockAuthStatus = "authenticated";

    renderHook(() => useMigrateLocalFavoritesOnLogin());
    await flushAsync();

    expect(mockBulkUpsert).not.toHaveBeenCalled();
  });

  it("payload corrompu (non-array / JSON invalide) : pas d'appel bulk", async () => {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, '{"not":"an-array"}');
    mockAuthStatus = "authenticated";

    renderHook(() => useMigrateLocalFavoritesOnLogin());
    await flushAsync();

    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, "not-json{");
    // ranRef est déjà posé — même un payload corrompu ne re-déclenche rien.
    await flushAsync();

    expect(mockBulkUpsert).not.toHaveBeenCalled();
  });

  it("aucune cible valide dans le storage : pas d'appel bulk", async () => {
    await AsyncStorage.setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify([{ type: "game", targetId: -1 }, { foo: "bar" }]),
    );
    mockAuthStatus = "authenticated";

    renderHook(() => useMigrateLocalFavoritesOnLogin());
    await flushAsync();

    expect(mockBulkUpsert).not.toHaveBeenCalled();
  });
});
