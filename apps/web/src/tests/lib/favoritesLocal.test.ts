/**
 * Tests packages/api-client — isValidFavoriteEntry, remoteToFavoriteEntry,
 * favoriteKey, LOCAL_FAVORITES_MAX_ENTRIES.
 *
 * isValidFavoriteEntry valide un payload localStorage USER-MUTABLE : une entrée
 * corrompue (type invalide, targetId non-number, etc.) doit être rejetée silencieusement
 * pour ne pas crasher la page favoris.
 */

import type { Favorite } from "@gamestackr/api-client";
import {
  favoriteKey,
  isValidFavoriteEntry,
  LOCAL_FAVORITES_MAX_ENTRIES,
  remoteToFavoriteEntry,
} from "@gamestackr/api-client";
import { describe, expect, it } from "vitest";

// ---------------------------------------------------------------------------
// Fixtures minimales
// ---------------------------------------------------------------------------

const validGame = {
  id: 5,
  slug: "hollow-knight",
  name: "Hollow Knight",
  assets: [],
  first_release_year: 2017,
  category: "MAIN_GAME",
};

const validVideo = {
  id: 12,
  youtube_id: "vid123",
  name: "Celeste — Chapitre 1",
  thumbnail_url: "https://img.yt/thumb.jpg",
  playlist_id: 7,
  game_name: "Celeste",
  game_slug: "celeste",
};

const validGameEntry = {
  type: "game" as const,
  targetId: 5,
  addedAt: "2026-01-01T00:00:00Z",
  serverId: null,
  game: validGame,
  video: null,
};

const validVideoEntry = {
  type: "video" as const,
  targetId: 12,
  addedAt: "2026-01-02T00:00:00Z",
  serverId: null,
  game: null,
  video: validVideo,
};

// ---------------------------------------------------------------------------
// isValidFavoriteEntry
// ---------------------------------------------------------------------------

describe("isValidFavoriteEntry", () => {
  it("accepte une entrée game valide", () => {
    expect(isValidFavoriteEntry(validGameEntry)).toBe(true);
  });

  it("accepte une entrée video valide", () => {
    expect(isValidFavoriteEntry(validVideoEntry)).toBe(true);
  });

  it("rejette null", () => {
    expect(isValidFavoriteEntry(null)).toBe(false);
  });

  it("rejette un non-objet (string, number, array)", () => {
    expect(isValidFavoriteEntry("game:5")).toBe(false);
    expect(isValidFavoriteEntry(42)).toBe(false);
    expect(isValidFavoriteEntry([validGameEntry])).toBe(false);
  });

  it("rejette un type invalide ('playlist', 'creator', undefined)", () => {
    expect(isValidFavoriteEntry({ ...validGameEntry, type: "playlist" })).toBe(false);
    expect(isValidFavoriteEntry({ ...validGameEntry, type: "creator" })).toBe(false);
    expect(isValidFavoriteEntry({ ...validGameEntry, type: undefined })).toBe(false);
  });

  it("rejette targetId non-number (string, null, undefined)", () => {
    expect(isValidFavoriteEntry({ ...validGameEntry, targetId: "5" })).toBe(false);
    expect(isValidFavoriteEntry({ ...validGameEntry, targetId: null })).toBe(false);
    expect(isValidFavoriteEntry({ ...validGameEntry, targetId: undefined })).toBe(false);
  });

  it("rejette addedAt non-string", () => {
    expect(isValidFavoriteEntry({ ...validGameEntry, addedAt: 1234567890 })).toBe(false);
    expect(isValidFavoriteEntry({ ...validGameEntry, addedAt: null })).toBe(false);
  });

  it("rejette type='game' avec game=null", () => {
    expect(isValidFavoriteEntry({ ...validGameEntry, game: null })).toBe(false);
  });

  it("rejette type='video' avec video=null", () => {
    expect(isValidFavoriteEntry({ ...validVideoEntry, video: null })).toBe(false);
  });

  it("accepte type='game' même si video est null (cross-type normal)", () => {
    // game présent + video null = entrée game valide
    expect(isValidFavoriteEntry({ ...validGameEntry, video: null })).toBe(true);
  });

  it("accepte type='video' même si game est null (cross-type normal)", () => {
    // video présente + game null = entrée video valide
    expect(isValidFavoriteEntry({ ...validVideoEntry, game: null })).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// remoteToFavoriteEntry
// ---------------------------------------------------------------------------

describe("remoteToFavoriteEntry", () => {
  const makeFavorite = (overrides: Partial<Favorite> = {}): Favorite =>
    ({
      id: 99,
      type: "game",
      game: validGame,
      video: null,
      created_at: "2026-03-15T12:00:00Z",
      ...overrides,
    }) as Favorite;

  it("mappe un favori game : targetId = game.id, serverId = f.id, addedAt = created_at", () => {
    const entry = remoteToFavoriteEntry(makeFavorite());
    expect(entry.type).toBe("game");
    expect(entry.targetId).toBe(5); // game.id
    expect(entry.serverId).toBe(99); // f.id
    expect(entry.addedAt).toBe("2026-03-15T12:00:00Z");
    expect(entry.game).toEqual(validGame);
    expect(entry.video).toBeNull();
  });

  it("mappe un favori video : targetId = video.id", () => {
    const entry = remoteToFavoriteEntry(
      makeFavorite({ type: "video", game: null, video: validVideo as never }),
    );
    expect(entry.type).toBe("video");
    expect(entry.targetId).toBe(12); // video.id
    expect(entry.video).toEqual(validVideo);
    expect(entry.game).toBeNull();
  });

  it("targetId fallback à 0 si game et video sont tous les deux absents", () => {
    const entry = remoteToFavoriteEntry(makeFavorite({ game: null, video: null }));
    expect(entry.targetId).toBe(0);
  });

  it("game null-coalescé à null (jamais undefined)", () => {
    const entry = remoteToFavoriteEntry(makeFavorite({ game: undefined as never }));
    expect(entry.game).toBeNull();
  });

  it("video null-coalescé à null (jamais undefined)", () => {
    const entry = remoteToFavoriteEntry(makeFavorite({ video: undefined as never }));
    expect(entry.video).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// favoriteKey
// ---------------------------------------------------------------------------

describe("favoriteKey", () => {
  it("retourne 'game:<id>' pour un favori game", () => {
    expect(favoriteKey("game", 5)).toBe("game:5");
  });

  it("retourne 'video:<id>' pour un favori video", () => {
    expect(favoriteKey("video", 5)).toBe("video:5");
  });

  it("un jeu et une vidéo de même id ont des clés distinctes (pas de collision)", () => {
    expect(favoriteKey("game", 5)).not.toBe(favoriteKey("video", 5));
  });
});

// ---------------------------------------------------------------------------
// LOCAL_FAVORITES_MAX_ENTRIES
// ---------------------------------------------------------------------------

describe("LOCAL_FAVORITES_MAX_ENTRIES", () => {
  it("est un nombre positif (borne anti-payload absurde)", () => {
    expect(typeof LOCAL_FAVORITES_MAX_ENTRIES).toBe("number");
    expect(LOCAL_FAVORITES_MAX_ENTRIES).toBeGreaterThan(0);
  });

  it("vaut 500 (valeur contractuelle documentée)", () => {
    expect(LOCAL_FAVORITES_MAX_ENTRIES).toBe(500);
  });
});
