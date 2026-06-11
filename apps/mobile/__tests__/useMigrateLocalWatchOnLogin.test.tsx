/**
 * Tests du hook useMigrateLocalWatchOnLogin
 * (apps/mobile/src/watch/useMigrateLocalWatchOnLogin.ts).
 *
 * Au passage anonyme → connecté : lit l'historique « continue à regarder »
 * AsyncStorage, pousse le payload bulk `{video_id, progress_seconds}[]`
 * (entrées invalides ignorées), et purge le local au succès. 1 run max par
 * session, pas de retry sur payload vide / corrompu. Comportement aligné sur
 * le hook web `useMigrateLocalWatchOnLogin` et le miroir favoris mobile
 * (useMigrateLocalFavoritesOnLogin.test.tsx).
 *
 * api.useBulkUpsertWatchSessions et le store auth sont stubés ; AsyncStorage
 * est le mock stateful global (jest.setup.ts).
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import {
  CONTINUE_WATCHING_STORAGE_KEY,
  useLocalContinueWatchingStore,
} from "@/watch/localContinueWatching";
import { useMigrateLocalWatchOnLogin } from "@/watch/useMigrateLocalWatchOnLogin";

// ─── Stubs ───────────────────────────────────────────────────────────────────

const mockBulkUpsert = jest.fn();
jest.mock("@/api/queries", () => ({
  api: {
    useBulkUpsertWatchSessions: () => ({ mutate: mockBulkUpsert }),
  },
}));

let mockAuthStatus = "unauthenticated";
jest.mock("@/auth/store", () => ({
  // biome-ignore lint/suspicious/noExplicitAny: sélecteur zustand stubbé
  useAuthStore: (selector: any) => selector({ status: mockAuthStatus }),
}));

// ─── Fixtures ────────────────────────────────────────────────────────────────

/** Entrées stockées : le payload bulk ne lit que `videoId` + `progressSeconds`. */
const storedEntries = [
  { videoId: 10, progressSeconds: 120, youtubeId: "yt-a" },
  { videoId: 11, progressSeconds: 0, youtubeId: "yt-b" },
  // Invalides : ignorées par toPayload (legacy / corrompues).
  { videoId: 0, progressSeconds: 50 },
  { videoId: -3, progressSeconds: 50 },
  { youtubeId: "yt-sans-id", progressSeconds: 50 },
  { videoId: 12 },
  "junk",
  null,
];

/** Laisse l'effet asynchrone (lecture AsyncStorage) se résoudre. */
async function flushAsync() {
  await act(async () => {
    await Promise.resolve();
  });
}

describe("useMigrateLocalWatchOnLogin", () => {
  beforeEach(async () => {
    mockAuthStatus = "unauthenticated";
    mockBulkUpsert.mockReset();
    await AsyncStorage.clear();
    useLocalContinueWatchingStore.setState({ items: [], hydrated: false });
  });

  it("anonyme : aucune migration", async () => {
    await AsyncStorage.setItem(CONTINUE_WATCHING_STORAGE_KEY, JSON.stringify(storedEntries));

    renderHook(() => useMigrateLocalWatchOnLogin());
    await flushAsync();

    expect(mockBulkUpsert).not.toHaveBeenCalled();
  });

  it("transition vers connecté : bulk POST avec les entrées valides uniquement", async () => {
    await AsyncStorage.setItem(CONTINUE_WATCHING_STORAGE_KEY, JSON.stringify(storedEntries));

    const { rerender } = renderHook(() => useMigrateLocalWatchOnLogin());
    await flushAsync();
    expect(mockBulkUpsert).not.toHaveBeenCalled();

    // Login : status passe à authenticated → la migration se déclenche.
    mockAuthStatus = "authenticated";
    rerender({});

    await waitFor(() => expect(mockBulkUpsert).toHaveBeenCalledTimes(1));
    expect(mockBulkUpsert).toHaveBeenCalledWith(
      [
        { video_id: 10, progress_seconds: 120 },
        { video_id: 11, progress_seconds: 0 },
      ],
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it("déjà connecté au boot : la migration tourne aussi (retry d'un échec passé)", async () => {
    await AsyncStorage.setItem(CONTINUE_WATCHING_STORAGE_KEY, JSON.stringify(storedEntries));
    mockAuthStatus = "authenticated";

    renderHook(() => useMigrateLocalWatchOnLogin());

    await waitFor(() => expect(mockBulkUpsert).toHaveBeenCalledTimes(1));
  });

  it("une seule fois par session : pas de re-run sur re-render ni re-login", async () => {
    await AsyncStorage.setItem(CONTINUE_WATCHING_STORAGE_KEY, JSON.stringify(storedEntries));
    mockAuthStatus = "authenticated";

    const { rerender } = renderHook(() => useMigrateLocalWatchOnLogin());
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
    await AsyncStorage.setItem(CONTINUE_WATCHING_STORAGE_KEY, JSON.stringify(storedEntries));
    useLocalContinueWatchingStore.setState({
      items: [{ youtubeId: "yt-a" } as never],
      hydrated: true,
    });
    mockAuthStatus = "authenticated";

    renderHook(() => useMigrateLocalWatchOnLogin());
    await waitFor(() => expect(mockBulkUpsert).toHaveBeenCalledTimes(1));

    // Simule le succès serveur : le hook purge le local.
    const options = mockBulkUpsert.mock.calls[0][1] as { onSuccess: () => void };
    act(() => options.onSuccess());

    expect(useLocalContinueWatchingStore.getState().items).toEqual([]);
    await waitFor(async () => {
      expect(await AsyncStorage.getItem(CONTINUE_WATCHING_STORAGE_KEY)).toBeNull();
    });
  });

  it("échec du bulk : storage intact (nouvelle tentative au prochain boot)", async () => {
    await AsyncStorage.setItem(CONTINUE_WATCHING_STORAGE_KEY, JSON.stringify(storedEntries));
    mockAuthStatus = "authenticated";

    renderHook(() => useMigrateLocalWatchOnLogin());
    await waitFor(() => expect(mockBulkUpsert).toHaveBeenCalledTimes(1));

    // Pas d'appel à onSuccess (erreur serveur) → le storage n'est pas purgé.
    expect(await AsyncStorage.getItem(CONTINUE_WATCHING_STORAGE_KEY)).not.toBeNull();
  });

  it("storage vide : pas d'appel bulk", async () => {
    mockAuthStatus = "authenticated";

    renderHook(() => useMigrateLocalWatchOnLogin());
    await flushAsync();

    expect(mockBulkUpsert).not.toHaveBeenCalled();
  });

  it("payload corrompu (non-array / JSON invalide) : pas d'appel bulk", async () => {
    await AsyncStorage.setItem(CONTINUE_WATCHING_STORAGE_KEY, '{"not":"an-array"}');
    mockAuthStatus = "authenticated";

    renderHook(() => useMigrateLocalWatchOnLogin());
    await flushAsync();

    await AsyncStorage.setItem(CONTINUE_WATCHING_STORAGE_KEY, "not-json{");
    // ranRef est déjà posé — même un payload corrompu ne re-déclenche rien.
    await flushAsync();

    expect(mockBulkUpsert).not.toHaveBeenCalled();
  });

  it("aucune entrée valide dans le storage : pas d'appel bulk", async () => {
    await AsyncStorage.setItem(
      CONTINUE_WATCHING_STORAGE_KEY,
      JSON.stringify([{ videoId: -1, progressSeconds: 10 }, { foo: "bar" }]),
    );
    mockAuthStatus = "authenticated";

    renderHook(() => useMigrateLocalWatchOnLogin());
    await flushAsync();

    expect(mockBulkUpsert).not.toHaveBeenCalled();
  });
});
