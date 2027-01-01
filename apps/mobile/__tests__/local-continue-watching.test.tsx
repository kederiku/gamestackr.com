/**
 * Tests du path LOCAL anonyme de « Continuer à regarder » :
 *   - store AsyncStorage (src/watch/localContinueWatching.ts)
 *   - hook useLocalContinueWatching (src/watch/useContinueWatching.ts)
 *
 * Couvre (mêmes règles que le web, apps/web/src/watch/useContinueWatching.ts) :
 *   (1) hydratation : entrées valides exposées, TTL 14 j purgé, shape invalide écartée.
 *   (2) add : snapshot inséré en tête, persisté, dédup par youtubeId, cap 10.
 *   (3) règle « completed ne redescend JAMAIS » (add ET updateProgress).
 *   (4) updateProgress : position mise à jour, complétion dérivée au seuil 95 %.
 *   (5) reset : progress=0 + completed=false (« Recommencer du début »).
 *   (6) remove / clear / purge post-migration (clearLocalContinueWatching).
 *   (7) items visibles = non-complétées uniquement (logique de reprise).
 *   (8) ZÉRO appel api.* — le path anonyme est 100 % local.
 *
 * Le store étant module-level, son état est reset en beforeEach (pattern
 * useRecentlyViewed.test.tsx) ; AsyncStorage (mock stateful) est clear() aussi.
 */

import type { ContinueWatchingEntry } from "@gamestackr/api-client";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import {
  CONTINUE_WATCHING_STORAGE_KEY,
  clearLocalContinueWatching,
  useLocalContinueWatchingStore,
} from "@/watch/localContinueWatching";
import { useLocalContinueWatching } from "@/watch/useContinueWatching";

// ─── Stubs api.* ─────────────────────────────────────────────────────────────
// Le module useContinueWatching importe `api` (pour le path remote) — on le
// stubbe pour (a) éviter le client réel, (b) PROUVER que le path local ne
// touche jamais le réseau (aucun hook api.* appelé).

const mockApiSpies = {
  useWatchSessionsContinue: jest.fn(),
  useUpsertWatchSession: jest.fn(),
  useDeleteWatchSession: jest.fn(),
  useResetWatchSession: jest.fn(),
  useClearAllWatchSessions: jest.fn(),
};
jest.mock("@/api/queries", () => ({ api: mockApiSpies }));

const DAY_MS = 24 * 60 * 60 * 1000;

function makeEntry(overrides: Partial<ContinueWatchingEntry> = {}): ContinueWatchingEntry {
  return {
    videoId: 10,
    youtubeId: "yt-a",
    playlistId: 5,
    videoTitle: "Épisode 01",
    videoThumbnail: "https://img/1.jpg",
    videoDurationSeconds: 600,
    epNum: 1,
    totalEpisodes: 10,
    gameSlug: "zelda",
    gameName: "Zelda",
    creatorName: "Alice",
    creatorSlug: "alice",
    creatorAvatarUrl: null,
    progressSeconds: 120,
    watchedAt: new Date().toISOString(),
    completed: false,
    ...overrides,
  };
}

/** Snapshot d'ajout (le hook pose watchedAt/completed lui-même). */
function makeAddPayload(
  overrides: Partial<ContinueWatchingEntry> = {},
): Omit<ContinueWatchingEntry, "watchedAt" | "completed"> {
  const { watchedAt: _w, completed: _c, ...payload } = makeEntry(overrides);
  return payload;
}

/** Monte le hook et attend la fin de l'hydratation AsyncStorage. */
async function renderHydrated() {
  const utils = renderHook(() => useLocalContinueWatching());
  await waitFor(() => expect(utils.result.current.isLoading).toBe(false));
  return utils;
}

describe("useLocalContinueWatching", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useLocalContinueWatchingStore.setState({ items: [], hydrated: false });
    for (const spy of Object.values(mockApiSpies)) spy.mockReset();
  });

  // ─── (1) hydratation : TTL 14 j + validation de shape ──────────────────────

  it("expose les entrées persistées valides après hydratation", async () => {
    await AsyncStorage.setItem(
      CONTINUE_WATCHING_STORAGE_KEY,
      JSON.stringify([makeEntry({ youtubeId: "yt-a" }), makeEntry({ youtubeId: "yt-b" })]),
    );

    const { result } = await renderHydrated();

    expect(result.current.items.map((it) => it.youtubeId)).toEqual(["yt-a", "yt-b"]);
  });

  it("purge les entrées plus vieilles que 14 jours, garde les fraîches", async () => {
    await AsyncStorage.setItem(
      CONTINUE_WATCHING_STORAGE_KEY,
      JSON.stringify([
        makeEntry({
          youtubeId: "yt-vieille",
          watchedAt: new Date(Date.now() - 15 * DAY_MS).toISOString(),
        }),
        makeEntry({
          youtubeId: "yt-fraiche",
          watchedAt: new Date(Date.now() - 13 * DAY_MS).toISOString(),
        }),
      ]),
    );

    const { result } = await renderHydrated();

    expect(result.current.items.map((it) => it.youtubeId)).toEqual(["yt-fraiche"]);
  });

  it("écarte les entrées de shape invalide et dérive completed pour les entrées legacy", async () => {
    // Simulation d'un storage legacy SANS le champ `completed` (ajouté
    // tardivement au shape) : 590/600 ≥ 95 % → completed dérivé à true.
    const { completed: _omitted, ...legacy } = makeEntry({
      youtubeId: "yt-legacy",
      progressSeconds: 590,
    });
    await AsyncStorage.setItem(
      CONTINUE_WATCHING_STORAGE_KEY,
      JSON.stringify([legacy, { youtubeId: "yt-corrompue" }, "junk", null]),
    );

    await renderHydrated();

    const stored = useLocalContinueWatchingStore.getState().items;
    expect(stored).toHaveLength(1);
    expect(stored[0]?.youtubeId).toBe("yt-legacy");
    expect(stored[0]?.completed).toBe(true);
  });

  // ─── (2) add : tête de liste, dédup, cap, persistance ──────────────────────

  it("add insère en tête, persiste sous la bonne clé et déduplique par youtubeId", async () => {
    const { result } = await renderHydrated();

    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-a", progressSeconds: 30 })));
    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-b", progressSeconds: 40 })));
    // Re-visionnage de yt-a → remonte en tête, sans doublon.
    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-a", progressSeconds: 50 })));

    expect(result.current.items.map((it) => it.youtubeId)).toEqual(["yt-a", "yt-b"]);
    expect(result.current.items[0]?.progressSeconds).toBe(50);

    await waitFor(async () => {
      const raw = await AsyncStorage.getItem(CONTINUE_WATCHING_STORAGE_KEY);
      const parsed = JSON.parse(raw ?? "[]") as ContinueWatchingEntry[];
      expect(parsed.map((it) => it.youtubeId)).toEqual(["yt-a", "yt-b"]);
    });
  });

  it("add avec progress=0 préserve la progression existante (pas d'écrasement)", async () => {
    const { result } = await renderHydrated();

    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-a", progressSeconds: 240 })));
    // Ré-ouverture de la vidéo (add au premier flush, position pas encore lue).
    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-a", progressSeconds: 0 })));

    expect(result.current.items[0]?.progressSeconds).toBe(240);
  });

  it("cap à 10 entrées : la plus ancienne est éjectée", async () => {
    const { result } = await renderHydrated();

    act(() => {
      for (let i = 1; i <= 11; i++) {
        result.current.add(makeAddPayload({ youtubeId: `yt-${i}`, playlistId: i }));
      }
    });

    expect(result.current.items).toHaveLength(10);
    expect(result.current.items[0]?.youtubeId).toBe("yt-11");
    // yt-1 (la plus ancienne) a été éjectée.
    expect(result.current.items.some((it) => it.youtubeId === "yt-1")).toBe(false);
  });

  // ─── (3) completed ne redescend JAMAIS ──────────────────────────────────────

  it("une entrée complétée reste complétée même si un add repasse une position basse", async () => {
    const { result } = await renderHydrated();

    // 590/600 ≥ 95 % → completed.
    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-a", progressSeconds: 590 })));
    expect(useLocalContinueWatchingStore.getState().items[0]?.completed).toBe(true);

    // Re-visionnage depuis le début : la position redescend, pas le flag.
    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-a", progressSeconds: 20 })));

    const entry = useLocalContinueWatchingStore.getState().items[0];
    expect(entry?.progressSeconds).toBe(20);
    expect(entry?.completed).toBe(true);
  });

  it("updateProgress ne redescend jamais completed", async () => {
    const { result } = await renderHydrated();

    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-a", progressSeconds: 590 })));
    act(() => result.current.updateProgress(10, "yt-a", 60));

    const entry = useLocalContinueWatchingStore.getState().items[0];
    expect(entry?.progressSeconds).toBe(60);
    expect(entry?.completed).toBe(true);
  });

  // ─── (4) updateProgress ─────────────────────────────────────────────────────

  it("updateProgress met à jour la position et dérive completed au seuil 95 %", async () => {
    const { result } = await renderHydrated();

    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-a", progressSeconds: 120 })));
    act(() => result.current.updateProgress(10, "yt-a", 300));
    expect(useLocalContinueWatchingStore.getState().items[0]?.progressSeconds).toBe(300);
    expect(useLocalContinueWatchingStore.getState().items[0]?.completed).toBe(false);

    act(() => result.current.updateProgress(10, "yt-a", 595));
    expect(useLocalContinueWatchingStore.getState().items[0]?.completed).toBe(true);
  });

  it("updateProgress sur un youtubeId inconnu ou avec une valeur invalide → no-op", async () => {
    const { result } = await renderHydrated();

    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-a", progressSeconds: 120 })));
    act(() => result.current.updateProgress(10, "yt-inconnu", 300));
    act(() => result.current.updateProgress(10, "yt-a", -5));
    act(() => result.current.updateProgress(10, "yt-a", Number.NaN));

    expect(useLocalContinueWatchingStore.getState().items[0]?.progressSeconds).toBe(120);
  });

  // ─── (5) reset ──────────────────────────────────────────────────────────────

  it("reset remet progress=0 et completed=false (Recommencer du début)", async () => {
    const { result } = await renderHydrated();

    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-a", progressSeconds: 590 })));
    act(() => result.current.reset("yt-a"));

    const entry = useLocalContinueWatchingStore.getState().items[0];
    expect(entry?.progressSeconds).toBe(0);
    expect(entry?.completed).toBe(false);
    // L'entrée redevient visible dans la liste de reprise.
    expect(result.current.items.map((it) => it.youtubeId)).toEqual(["yt-a"]);
  });

  // ─── (6) remove / clear / purge migration ───────────────────────────────────

  it("remove retire l'entrée ciblée, clear vide tout", async () => {
    const { result } = await renderHydrated();

    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-a" })));
    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-b", playlistId: 6 })));

    act(() => result.current.remove("yt-a"));
    expect(result.current.items.map((it) => it.youtubeId)).toEqual(["yt-b"]);

    act(() => result.current.clear());
    expect(result.current.items).toEqual([]);
  });

  it("clearLocalContinueWatching purge le store mémoire ET le storage", async () => {
    const { result } = await renderHydrated();
    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-a" })));

    act(() => clearLocalContinueWatching());

    expect(useLocalContinueWatchingStore.getState().items).toEqual([]);
    await waitFor(async () => {
      expect(await AsyncStorage.getItem(CONTINUE_WATCHING_STORAGE_KEY)).toBeNull();
    });
  });

  // ─── (7) items visibles = reprise uniquement ────────────────────────────────

  it("filtre les entrées complétées de items (le store brut les garde)", async () => {
    await AsyncStorage.setItem(
      CONTINUE_WATCHING_STORAGE_KEY,
      JSON.stringify([
        makeEntry({ youtubeId: "yt-finie", progressSeconds: 590, completed: true }),
        makeEntry({ youtubeId: "yt-en-cours", playlistId: 6 }),
      ]),
    );

    const { result } = await renderHydrated();

    expect(result.current.items.map((it) => it.youtubeId)).toEqual(["yt-en-cours"]);
    // Le store brut garde l'entrée complétée (indicateurs « vu », reprise).
    expect(useLocalContinueWatchingStore.getState().items).toHaveLength(2);
  });

  // ─── (8) zéro réseau ────────────────────────────────────────────────────────

  it("n'appelle AUCUN hook api.* (path 100 % local)", async () => {
    const { result } = await renderHydrated();

    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-a", progressSeconds: 30 })));
    act(() => result.current.updateProgress(10, "yt-a", 60));
    act(() => result.current.reset("yt-a"));
    act(() => result.current.remove("yt-a"));
    act(() => result.current.clear());

    for (const spy of Object.values(mockApiSpies)) {
      expect(spy).not.toHaveBeenCalled();
    }
  });
});
