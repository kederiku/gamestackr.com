/**
 * Tests de la factory de liste persistée (apps/mobile/src/lib/persistedListStore.ts).
 *
 * Couvre le scaffolding générique (équivalent mobile de usePersistedList web) :
 *   (1) hydrate sans clé stockée → liste vide + hydrated=true.
 *   (2) hydrate lit, parse et applique `sanitize`.
 *   (3) hydrate avec JSON corrompu ou non-tableau → liste vide SANS throw.
 *   (4) setItems après hydratation → état mis à jour + écriture AsyncStorage.
 *   (5) setItems no-op (même référence) → aucune écriture.
 *   (6) setItems AVANT la fin de l'hydratation → mutation optimiste puis
 *       rejouée sur les données persistées (l'add du mount n'est pas écrasé).
 *   (7) hydrate concurrent / répété → un seul read, idempotent.
 *
 * Le mock AsyncStorage (jest.setup.ts) est stateful dans le fichier : on le
 * clear() en beforeEach. Chaque test crée son propre store avec une clé
 * unique — pas d'état module-level partagé entre tests.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createPersistedListStore } from "@/lib/persistedListStore";

/** Sanitize de test : ne garde que les strings (assez pour vérifier que la
 *  factory l'applique bien au parse). */
const keepStrings = (parsed: unknown[]): string[] =>
  parsed.filter((it): it is string => typeof it === "string");

let keyCounter = 0;
/** Clé unique par test : isole les stores créés à la volée. */
const nextKey = () => `test.persisted-list.${keyCounter++}`;

/** Attend que les écritures fire-and-forget (promesses non await-ées) flushent. */
const flushMicrotasks = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe("createPersistedListStore", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.restoreAllMocks();
  });

  // ─── (1) hydrate sans clé ───────────────────────────────────────────────────

  it("hydrate sans clé stockée → items vide + hydrated=true", async () => {
    const store = createPersistedListStore<string>(nextKey(), keepStrings);

    await store.getState().hydrate();

    expect(store.getState().items).toEqual([]);
    expect(store.getState().hydrated).toBe(true);
  });

  // ─── (2) hydrate + sanitize ─────────────────────────────────────────────────

  it("hydrate lit le storage et applique sanitize sur le tableau parsé", async () => {
    const key = nextKey();
    await AsyncStorage.setItem(key, JSON.stringify(["a", 42, "b", null]));
    const store = createPersistedListStore<string>(key, keepStrings);

    await store.getState().hydrate();

    expect(store.getState().items).toEqual(["a", "b"]);
  });

  // ─── (3) payloads corrompus ─────────────────────────────────────────────────

  it("hydrate avec JSON corrompu → vide SANS throw", async () => {
    const key = nextKey();
    await AsyncStorage.setItem(key, "not-json{");
    const store = createPersistedListStore<string>(key, keepStrings);

    await expect(store.getState().hydrate()).resolves.toBeUndefined();

    expect(store.getState().items).toEqual([]);
    expect(store.getState().hydrated).toBe(true);
  });

  it("hydrate avec JSON non-tableau → vide", async () => {
    const key = nextKey();
    await AsyncStorage.setItem(key, JSON.stringify({ pas: "un tableau" }));
    const store = createPersistedListStore<string>(key, keepStrings);

    await store.getState().hydrate();

    expect(store.getState().items).toEqual([]);
  });

  // ─── (4) setItems après hydratation ─────────────────────────────────────────

  it("setItems après hydratation → état mis à jour + setItem avec la clé", async () => {
    const key = nextKey();
    const store = createPersistedListStore<string>(key, keepStrings);
    await store.getState().hydrate();

    const setItemSpy = jest.spyOn(AsyncStorage, "setItem");
    setItemSpy.mockClear();

    store.getState().setItems((current) => ["x", ...current]);

    expect(store.getState().items).toEqual(["x"]);
    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(setItemSpy).toHaveBeenCalledWith(key, JSON.stringify(["x"]));
  });

  // ─── (5) no-op → pas d'écriture ─────────────────────────────────────────────

  it("setItems retournant la même référence → aucune écriture", async () => {
    const key = nextKey();
    await AsyncStorage.setItem(key, JSON.stringify(["a"]));
    const store = createPersistedListStore<string>(key, keepStrings);
    await store.getState().hydrate();

    const setItemSpy = jest.spyOn(AsyncStorage, "setItem");
    setItemSpy.mockClear();

    store.getState().setItems((current) => current);

    expect(setItemSpy).not.toHaveBeenCalled();
    expect(store.getState().items).toEqual(["a"]);
  });

  // ─── (6) mutation avant la fin de l'hydratation ─────────────────────────────

  it("setItems avant hydrate → optimiste, puis rejoué sur les données persistées", async () => {
    const key = nextKey();
    await AsyncStorage.setItem(key, JSON.stringify(["persisté"]));
    const store = createPersistedListStore<string>(key, keepStrings);

    // Mutation AVANT toute hydratation (cas réel : add() au mount d'un écran).
    store.getState().setItems((current) => ["nouveau", ...current]);
    // Optimiste : visible immédiatement, même si le storage n'est pas lu.
    expect(store.getState().items).toEqual(["nouveau"]);

    await store.getState().hydrate();

    // La mutation est rejouée sur les données persistées — rien n'est écrasé.
    expect(store.getState().items).toEqual(["nouveau", "persisté"]);
    expect(store.getState().hydrated).toBe(true);

    // Et le résultat fusionné est persisté.
    await flushMicrotasks();
    expect(await AsyncStorage.getItem(key)).toBe(JSON.stringify(["nouveau", "persisté"]));
  });

  // ─── (7) hydratation concurrente / répétée ──────────────────────────────────

  it("hydrate appelé deux fois en parallèle → un seul read AsyncStorage", async () => {
    const key = nextKey();
    const store = createPersistedListStore<string>(key, keepStrings);
    const getItemSpy = jest.spyOn(AsyncStorage, "getItem");
    getItemSpy.mockClear();

    await Promise.all([store.getState().hydrate(), store.getState().hydrate()]);

    expect(getItemSpy).toHaveBeenCalledTimes(1);
  });

  it("hydrate après hydratation terminée → no-op (n'écrase pas les mutations)", async () => {
    const key = nextKey();
    const store = createPersistedListStore<string>(key, keepStrings);
    await store.getState().hydrate();
    store.getState().setItems(() => ["muté"]);

    const getItemSpy = jest.spyOn(AsyncStorage, "getItem");
    getItemSpy.mockClear();

    await store.getState().hydrate();

    expect(getItemSpy).not.toHaveBeenCalled();
    expect(store.getState().items).toEqual(["muté"]);
  });
});
