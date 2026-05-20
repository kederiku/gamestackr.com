/**
 * Tests home/store — generate / loadMore / reset + edge cases P2 (idempotence,
 * dedup case-insensitive, filtres slug/games_count).
 */

import { act } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { useHomeStore } from "@/home/store";

beforeEach(() => {
  act(() => useHomeStore.getState().reset());
});

describe("home/store", () => {
  it("generate produit une queue de rows", () => {
    act(() => useHomeStore.getState().reset());
    const tags = [
      { id: 1, name: "Action", slug: "action", games_count: 50 },
      { id: 2, name: "Indie", slug: "indie", games_count: 30 },
    ];
    const genres = [{ id: 1, name: "RPG", slug: "rpg", games_count: 40 }];
    const franchises = [{ id: 1, name: "Witcher", slug: "witcher", games_count: 50 }];
    act(() => useHomeStore.getState().generate({ tags, genres, franchises }));
    expect(useHomeStore.getState().rowOrder).toBeTruthy();
    expect((useHomeStore.getState().rowOrder ?? []).length).toBeGreaterThan(0);
  });

  it("loadMore incrémente visibleCount jusqu'à la longueur", () => {
    // Génère assez de rows pour permettre l'incrément (sinon cap immédiat).
    act(() => useHomeStore.getState().reset());
    const tags = Array.from({ length: 20 }, (_, i) => ({
      id: 100 + i,
      name: `Tag${i}`,
      slug: `tag-${i}`,
      games_count: 50,
    }));
    act(() =>
      useHomeStore.getState().generate({ tags, genres: [], franchises: [] }),
    );
    const before = useHomeStore.getState().visibleCount;
    act(() => useHomeStore.getState().loadMore());
    const after = useHomeStore.getState().visibleCount;
    expect(after).toBeGreaterThan(before);
  });

  it("reset remet rowOrder à null", () => {
    act(() => useHomeStore.getState().reset());
    expect(useHomeStore.getState().rowOrder).toBeNull();
  });

  it("ignore les items sans slug ou avec count trop bas", () => {
    act(() => useHomeStore.getState().reset());
    const tags = [
      { id: 1, name: "Trop peu", slug: "trop-peu", games_count: 2 }, // < MIN
      { id: 2, name: "Pas de slug", games_count: 50 }, // pas de slug
      { id: 3, name: "OK", slug: "ok", games_count: 50 },
    ];
    act(() => useHomeStore.getState().generate({ tags, genres: [], franchises: [] }));
    const rows = useHomeStore.getState().rowOrder ?? [];
    // Seul "OK" devrait passer
    expect(rows.length).toBe(1);
    expect(rows[0]?.slug).toBe("ok");
  });
});

describe("useHomeStore — edge cases (P2)", () => {
  it("generate avec toutes sources vides → rowOrder = []", () => {
    act(() =>
      useHomeStore.getState().generate({ tags: [], genres: [], franchises: [] }),
    );
    expect(useHomeStore.getState().rowOrder).toEqual([]);
  });

  it("generate idempotent : 2e appel remplace la queue précédente", () => {
    const tags1 = [
      { id: 1, name: "Action", slug: "action", games_count: 50 },
    ];
    const tags2 = [
      { id: 99, name: "Indie", slug: "indie", games_count: 50 },
    ];
    act(() =>
      useHomeStore.getState().generate({ tags: tags1, genres: [], franchises: [] }),
    );
    const first = useHomeStore.getState().rowOrder;
    expect(first?.length).toBe(1);
    expect(first?.[0]?.slug).toBe("action");

    act(() =>
      useHomeStore.getState().generate({ tags: tags2, genres: [], franchises: [] }),
    );
    const second = useHomeStore.getState().rowOrder;
    expect(second?.length).toBe(1);
    expect(second?.[0]?.slug).toBe("indie");
  });

  it("loadMore sur rowOrder=null est un no-op (pas de crash)", () => {
    expect(useHomeStore.getState().rowOrder).toBeNull();
    act(() => useHomeStore.getState().loadMore());
    expect(useHomeStore.getState().rowOrder).toBeNull();
  });

  it("dedup case-insensitive sur les titres (priorité genre > franchise > tag)", () => {
    // 3 sources avec titre identique "Action" (différentes casse).
    // Seul le genre doit survivre (priorité).
    act(() =>
      useHomeStore.getState().generate({
        tags: [{ id: 1, name: "ACTION", slug: "action-tag", games_count: 50 }],
        genres: [{ id: 2, name: "Action", slug: "action", games_count: 50 }],
        franchises: [{ id: 3, name: "action", slug: "action-fr", games_count: 50 }],
      }),
    );
    const rows = useHomeStore.getState().rowOrder ?? [];
    expect(rows.length).toBe(1);
    // Le genre a la priorité (cf. store.ts comment : "genre > franchise > tag")
    // Mais après shuffle, l'ordre n'est pas garanti. On vérifie juste que c'est
    // l'entrée genre qui passe.
    expect(rows[0]?.kind).toBe("genre");
    expect(rows[0]?.slug).toBe("action");
  });

  it("filtre les items sans slug même si games_count élevé", () => {
    act(() =>
      useHomeStore.getState().generate({
        tags: [{ id: 1, name: "OK", slug: "ok", games_count: 50 }],
        genres: [{ id: 2, name: "Pas de slug", games_count: 100 }],
        franchises: [],
      }),
    );
    const rows = useHomeStore.getState().rowOrder ?? [];
    // Seul "OK" passe (le genre sans slug est exclu).
    expect(rows.length).toBe(1);
    expect(rows[0]?.slug).toBe("ok");
  });

  it("filtre les items avec games_count < seuil (MIN_GAMES_PER_ROW=10)", () => {
    act(() =>
      useHomeStore.getState().generate({
        tags: [
          { id: 1, name: "Suffisant", slug: "ok", games_count: 50 },
          { id: 2, name: "Trop peu", slug: "few", games_count: 5 },
        ],
        genres: [],
        franchises: [],
      }),
    );
    const rows = useHomeStore.getState().rowOrder ?? [];
    expect(rows.length).toBe(1);
    expect(rows[0]?.slug).toBe("ok");
  });

  it("laisse passer les items sans games_count annoté (legacy backend)", () => {
    // games_count undefined → l'item passe (le check se reportera côté
    // HomeRow.tsx après fetch). Cf. comment dans store.ts.
    act(() =>
      useHomeStore.getState().generate({
        tags: [{ id: 1, name: "Legacy", slug: "legacy" }],
        genres: [],
        franchises: [],
      }),
    );
    expect((useHomeStore.getState().rowOrder ?? []).length).toBe(1);
  });

  it("loadMore incrémente visibleCount par LOAD_MORE_INCREMENT (4)", () => {
    const tags = Array.from({ length: 20 }, (_, i) => ({
      id: 100 + i,
      name: `Tag${i}`,
      slug: `tag-${i}`,
      games_count: 50,
    }));
    act(() => useHomeStore.getState().generate({ tags, genres: [], franchises: [] }));
    const before = useHomeStore.getState().visibleCount;
    act(() => useHomeStore.getState().loadMore());
    const after = useHomeStore.getState().visibleCount;
    expect(after - before).toBe(4);
  });

  it("loadMore cap à rowOrder.length", () => {
    act(() =>
      useHomeStore.getState().generate({
        tags: [{ id: 1, name: "Une", slug: "une", games_count: 50 }],
        genres: [],
        franchises: [],
      }),
    );
    // rowOrder.length = 1, visibleCount initial = 8 → cap immédiat à 1.
    act(() => useHomeStore.getState().loadMore());
    expect(useHomeStore.getState().visibleCount).toBe(1);
  });

  it("reset met rowOrder à null et visibleCount à INITIAL_VISIBLE (8)", () => {
    act(() =>
      useHomeStore.getState().generate({
        tags: [{ id: 1, name: "X", slug: "x", games_count: 50 }],
        genres: [],
        franchises: [],
      }),
    );
    expect(useHomeStore.getState().rowOrder).not.toBeNull();
    act(() => useHomeStore.getState().reset());
    expect(useHomeStore.getState().rowOrder).toBeNull();
    expect(useHomeStore.getState().visibleCount).toBe(8);
  });
});
