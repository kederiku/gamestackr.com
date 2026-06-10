/**
 * Tests du store des préférences d'affichage (persistant) + migration douce
 * des anciennes clés localStorage RAW vers le format persist `{ state, version }`.
 */

import { act } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { migrateLegacyDisplayPrefs, useDisplayPrefsStore } from "@/prefs/store";

const DEFAULTS = {
  browseViewMode: "grid",
  studioGamesViewMode: "grid",
  gameDetailVersionsDensity: "comfortable",
  gameDetailMetaExpanded: false,
} as const;

/** Lit l'état persisté sous la clé du store (format persist `{ state }`). */
function readPersistedState(): Record<string, unknown> | null {
  const raw = localStorage.getItem(STORAGE_KEYS.displayPrefs);
  if (!raw) return null;
  return (JSON.parse(raw) as { state: Record<string, unknown> }).state;
}

beforeEach(() => {
  // setState AVANT clear : le middleware persist écrit à chaque set — en
  // inversant, la clé du store réapparaîtrait et fausserait la migration.
  useDisplayPrefsStore.setState({ ...DEFAULTS });
  localStorage.clear();
});

describe("useDisplayPrefsStore", () => {
  it("expose les défauts (grid / grid / comfortable / fermé)", () => {
    const s = useDisplayPrefsStore.getState();
    expect(s.browseViewMode).toBe("grid");
    expect(s.studioGamesViewMode).toBe("grid");
    expect(s.gameDetailVersionsDensity).toBe("comfortable");
    expect(s.gameDetailMetaExpanded).toBe(false);
  });

  it("chaque setter met à jour sa préférence ET persiste sous la clé unique", () => {
    act(() => {
      useDisplayPrefsStore.getState().setBrowseViewMode("list");
      useDisplayPrefsStore.getState().setStudioGamesViewMode("list");
      useDisplayPrefsStore.getState().setGameDetailVersionsDensity("compact");
      useDisplayPrefsStore.getState().setGameDetailMetaExpanded(true);
    });
    const s = useDisplayPrefsStore.getState();
    expect(s.browseViewMode).toBe("list");
    expect(s.studioGamesViewMode).toBe("list");
    expect(s.gameDetailVersionsDensity).toBe("compact");
    expect(s.gameDetailMetaExpanded).toBe(true);
    expect(readPersistedState()).toMatchObject({
      browseViewMode: "list",
      studioGamesViewMode: "list",
      gameDetailVersionsDensity: "compact",
      gameDetailMetaExpanded: true,
    });
  });
});

describe("migrateLegacyDisplayPrefs — absorption des clés RAW", () => {
  it("absorbe les anciennes clés comme état initial puis les supprime", async () => {
    localStorage.setItem(STORAGE_KEYS.browseViewMode, "list");
    localStorage.setItem(STORAGE_KEYS.gameDetailVersionsDensity, "compact");
    localStorage.setItem(STORAGE_KEYS.gameDetailMetaExpanded, "true");

    migrateLegacyDisplayPrefs();

    // Les valeurs absorbées sont écrites au format persist…
    expect(readPersistedState()).toMatchObject({
      browseViewMode: "list",
      // studioGamesViewMode absent du legacy → défaut.
      studioGamesViewMode: "grid",
      gameDetailVersionsDensity: "compact",
      gameDetailMetaExpanded: true,
    });
    // …et les clés RAW sont purgées (one-shot).
    expect(localStorage.getItem(STORAGE_KEYS.browseViewMode)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.gameDetailVersionsDensity)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.gameDetailMetaExpanded)).toBeNull();

    // La réhydratation du store lit le résultat migré.
    await act(() => useDisplayPrefsStore.persist.rehydrate());
    expect(useDisplayPrefsStore.getState().browseViewMode).toBe("list");
    expect(useDisplayPrefsStore.getState().gameDetailVersionsDensity).toBe("compact");
    expect(useDisplayPrefsStore.getState().gameDetailMetaExpanded).toBe(true);
  });

  it("valeur RAW inattendue (storage user-mutable) → décodée vers le défaut", () => {
    localStorage.setItem(STORAGE_KEYS.browseViewMode, "n'importe-quoi");
    migrateLegacyDisplayPrefs();
    expect(readPersistedState()).toMatchObject({ browseViewMode: "grid" });
  });

  it("si le store persist existe déjà, il reste la source de vérité (legacy nettoyé)", () => {
    localStorage.setItem(
      STORAGE_KEYS.displayPrefs,
      JSON.stringify({ state: { ...DEFAULTS, browseViewMode: "list" }, version: 0 }),
    );
    localStorage.setItem(STORAGE_KEYS.browseViewMode, "grid");

    migrateLegacyDisplayPrefs();

    expect(readPersistedState()).toMatchObject({ browseViewMode: "list" });
    expect(localStorage.getItem(STORAGE_KEYS.browseViewMode)).toBeNull();
  });

  it("aucune clé legacy → n'écrit rien (le store écrira au premier set)", () => {
    migrateLegacyDisplayPrefs();
    expect(localStorage.getItem(STORAGE_KEYS.displayPrefs)).toBeNull();
  });

  it("idempotente : un second run ne change rien", () => {
    localStorage.setItem(STORAGE_KEYS.browseViewMode, "list");
    migrateLegacyDisplayPrefs();
    const after = localStorage.getItem(STORAGE_KEYS.displayPrefs);
    migrateLegacyDisplayPrefs();
    expect(localStorage.getItem(STORAGE_KEYS.displayPrefs)).toBe(after);
  });
});
