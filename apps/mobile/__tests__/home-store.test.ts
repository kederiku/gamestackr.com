/**
 * Tests du store de la home (src/home/store.ts) — parité avec l'algo
 * `generate` web (apps/web/src/home/store.ts) :
 *   (1) filtre slug + games_count >= 10 (undefined laisse passer)
 *   (2) dédup par titre lowercase, priorité genre > franchise > tag
 *   (3) interleave creator toutes les 5 positions, creators sans slug exclus
 *   (4) caps par type de source (15 tags / 15 genres / 25 franchises)
 *   (5) pagination interne (visibleCount / loadMore / hasMore / reset)
 *   (6) migration persist v4 → v5 (reset propre du rowOrder)
 */

import { useHomeStore } from "@/home/store";

interface SourceItem {
  id: number;
  name: string;
  slug?: string;
  games_count?: number;
}

const tag = (id: number, name: string, games_count?: number, slug?: string): SourceItem => ({
  id,
  name,
  slug: slug ?? `${name.toLowerCase()}-${id}`,
  games_count,
});

const EMPTY_SOURCES = { tags: [], genres: [], franchises: [] };

describe("useHomeStore", () => {
  beforeEach(() => {
    // Reset l'état entre tests. Le persist middleware ne ré-hydrate pas
    // pendant les tests (AsyncStorage mocké renvoie null), donc setState
    // suffit.
    useHomeStore.setState({ rowOrder: null, visibleCount: 3 });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("conserve l'ordre des rangées pour une même suite de tirages", () => {
    const draws = [0.1, 0.9, 0.5, 0.2, 0.8, 0.6, 0.3];
    let index = 0;
    jest.spyOn(Math, "random").mockImplementation(() => draws[index++ % draws.length] ?? 0);
    const categories = (name: string) => [1, 2, 3].map((id) => tag(id, `${name} ${id}`, 10));
    useHomeStore.getState().generate({
      tags: categories("Tag"),
      genres: categories("Genre"),
      franchises: categories("Franchise"),
      creators: [
        { name: "Alice", slug: "alice" },
        { name: "Bob", slug: "bob" },
      ],
    });
    expect(useHomeStore.getState().rowOrder?.map((row) => row.key)).toEqual([
      "tag:1",
      "tag:2",
      "franchise:2",
      "franchise:3",
      "genre:1",
      "creator:bob",
      "franchise:1",
      "tag:3",
      "genre:3",
      "genre:2",
    ]);
  });

  describe("generate — filtre des sources", () => {
    it("exclut les items sans slug et ceux avec games_count < 10", () => {
      useHomeStore.getState().generate({
        ...EMPTY_SOURCES,
        tags: [
          { id: 1, name: "Action", slug: "action", games_count: 12 },
          { id: 2, name: "SansSlug", games_count: 50 },
          { id: 3, name: "Maigre", slug: "maigre", games_count: 9 },
        ],
      });
      const keys = useHomeStore.getState().rowOrder?.map((r) => r.key);
      expect(keys).toEqual(["tag:1"]);
    });

    it("laisse passer games_count undefined (backend sans annotation)", () => {
      useHomeStore.getState().generate({
        ...EMPTY_SOURCES,
        tags: [{ id: 4, name: "Inconnu", slug: "inconnu" }],
      });
      expect(useHomeStore.getState().rowOrder).toEqual([
        { kind: "tag", id: 4, slug: "inconnu", title: "Inconnu", key: "tag:4" },
      ]);
    });

    it("stocke le slug sur chaque row (titres cliquables vers les hubs)", () => {
      useHomeStore.getState().generate({
        tags: [tag(1, "Roguelike", 15)],
        genres: [tag(2, "RPG", 15)],
        franchises: [tag(3, "Zelda", 15)],
      });
      const rows = useHomeStore.getState().rowOrder ?? [];
      expect(rows).toHaveLength(3);
      for (const row of rows) {
        expect(row.slug).toBeTruthy();
      }
      expect(rows.map((r) => r.kind).sort()).toEqual(["franchise", "genre", "tag"]);
    });

    it("rowOrder vide (aucune source utilisable) — plus de row 'recent'", () => {
      useHomeStore.getState().generate(EMPTY_SOURCES);
      expect(useHomeStore.getState().rowOrder).toEqual([]);
    });

    it("reset visibleCount à INITIAL_VISIBLE (3) après generate", () => {
      useHomeStore.setState({ visibleCount: 100 });
      useHomeStore.getState().generate({ ...EMPTY_SOURCES, tags: [tag(1, "Action", 15)] });
      expect(useHomeStore.getState().visibleCount).toBe(3);
    });
  });

  describe("generate — dédup par titre", () => {
    it("dédoublonne par titre lowercase avec priorité genre > franchise > tag", () => {
      useHomeStore.getState().generate({
        genres: [{ id: 10, name: "Action", slug: "action-genre", games_count: 20 }],
        franchises: [{ id: 20, name: "action", slug: "action-franchise", games_count: 20 }],
        tags: [{ id: 30, name: "ACTION", slug: "action-tag", games_count: 20 }],
      });
      const rows = useHomeStore.getState().rowOrder ?? [];
      expect(rows).toHaveLength(1);
      expect(rows[0]).toEqual({
        kind: "genre",
        id: 10,
        slug: "action-genre",
        title: "Action",
        key: "genre:10",
      });
    });

    it("franchise gagne sur tag à titre égal", () => {
      useHomeStore.getState().generate({
        genres: [],
        franchises: [{ id: 20, name: "Zelda", slug: "zelda-fr", games_count: 20 }],
        tags: [{ id: 30, name: "zelda", slug: "zelda-tag", games_count: 20 }],
      });
      const rows = useHomeStore.getState().rowOrder ?? [];
      expect(rows).toHaveLength(1);
      expect(rows[0]?.kind).toBe("franchise");
    });
  });

  describe("generate — interleave creator", () => {
    it("insère un rang creator toutes les 5 positions jeux", () => {
      jest.spyOn(Math, "random").mockReturnValue(0.999);
      useHomeStore.getState().generate({
        ...EMPTY_SOURCES,
        tags: Array.from({ length: 12 }, (_, i) => tag(i + 1, `Tag${i + 1}`, 15)),
        creators: [
          { name: "Alice", slug: "alice", playlists_count: 42 },
          { name: "Bob", slug: "bob" },
        ],
      });
      const rows = useHomeStore.getState().rowOrder ?? [];
      // 12 rangs jeux + 2 creators insérés après les positions 5 et 10.
      expect(rows).toHaveLength(14);
      expect(rows[5]).toEqual({
        kind: "creator",
        slug: "alice",
        title: "Alice",
        key: "creator:alice",
        playlistsCount: 42,
      });
      expect(rows[11]).toMatchObject({ kind: "creator", slug: "bob", playlistsCount: null });
      // Aucun autre rang creator.
      expect(rows.filter((r) => r.kind === "creator")).toHaveLength(2);
    });

    it("exclut les creators sans slug", () => {
      useHomeStore.getState().generate({
        ...EMPTY_SOURCES,
        tags: Array.from({ length: 6 }, (_, i) => tag(i + 1, `Tag${i + 1}`, 15)),
        creators: [{ name: "SansSlug" }],
      });
      const rows = useHomeStore.getState().rowOrder ?? [];
      expect(rows.filter((r) => r.kind === "creator")).toHaveLength(0);
    });

    it("creators absents → queue 100% rangs jeux", () => {
      useHomeStore.getState().generate({
        ...EMPTY_SOURCES,
        tags: Array.from({ length: 6 }, (_, i) => tag(i + 1, `Tag${i + 1}`, 15)),
      });
      const rows = useHomeStore.getState().rowOrder ?? [];
      expect(rows).toHaveLength(6);
      expect(rows.every((r) => r.kind === "tag")).toBe(true);
    });
  });

  describe("generate — caps par source", () => {
    it("cape les tags à 15 rows", () => {
      useHomeStore.getState().generate({
        ...EMPTY_SOURCES,
        tags: Array.from({ length: 20 }, (_, i) => tag(i + 1, `Tag${i + 1}`, 15)),
      });
      expect(useHomeStore.getState().rowOrder).toHaveLength(15);
    });

    it("cape les genres à 15 rows", () => {
      useHomeStore.getState().generate({
        ...EMPTY_SOURCES,
        genres: Array.from({ length: 20 }, (_, i) => tag(i + 1, `Genre${i + 1}`, 10)),
      });
      expect(useHomeStore.getState().rowOrder).toHaveLength(15);
    });

    it("cape les franchises à 25 rows", () => {
      useHomeStore.getState().generate({
        ...EMPTY_SOURCES,
        franchises: Array.from({ length: 30 }, (_, i) => tag(i + 1, `Franchise${i + 1}`, 15)),
      });
      expect(useHomeStore.getState().rowOrder).toHaveLength(25);
    });
  });

  describe("loadMore", () => {
    it("incrémente visibleCount de 4 jusqu'à rowOrder.length", () => {
      useHomeStore.getState().generate({
        ...EMPTY_SOURCES,
        tags: Array.from({ length: 10 }, (_, i) => tag(i + 1, `Tag${i + 1}`, 15)),
      });
      expect(useHomeStore.getState().visibleCount).toBe(3);
      useHomeStore.getState().loadMore();
      expect(useHomeStore.getState().visibleCount).toBe(7);
      useHomeStore.getState().loadMore();
      expect(useHomeStore.getState().visibleCount).toBe(10);
      // Cap à rowOrder.length, pas au-delà.
      useHomeStore.getState().loadMore();
      expect(useHomeStore.getState().visibleCount).toBe(10);
    });

    it("no-op si rowOrder est null", () => {
      useHomeStore.setState({ rowOrder: null, visibleCount: 3 });
      useHomeStore.getState().loadMore();
      expect(useHomeStore.getState().visibleCount).toBe(3);
    });
  });

  describe("reset", () => {
    it("clear rowOrder à null et visibleCount à INITIAL_VISIBLE", () => {
      useHomeStore.getState().generate({ ...EMPTY_SOURCES, tags: [tag(1, "Action", 15)] });
      useHomeStore.setState({ visibleCount: 10 });
      useHomeStore.getState().reset();
      const state = useHomeStore.getState();
      expect(state.rowOrder).toBeNull();
      expect(state.visibleCount).toBe(3);
    });
  });

  describe("hasMore", () => {
    it("true tant que visibleCount < rowOrder.length", () => {
      useHomeStore.getState().generate({
        ...EMPTY_SOURCES,
        tags: Array.from({ length: 10 }, (_, i) => tag(i + 1, `Tag${i + 1}`, 15)),
      });
      expect(useHomeStore.getState().hasMore()).toBe(true);
      useHomeStore.setState({ visibleCount: 10 });
      expect(useHomeStore.getState().hasMore()).toBe(false);
    });

    it("false si rowOrder est null", () => {
      useHomeStore.setState({ rowOrder: null });
      expect(useHomeStore.getState().hasMore()).toBe(false);
    });
  });

  describe("migration persist v4 → v5", () => {
    it("reset le rowOrder persisté en v4 (kinds périmés : 'recent', tags sans slug)", () => {
      const migrate = useHomeStore.persist.getOptions().migrate;
      expect(migrate).toBeDefined();
      const migrated = migrate?.(
        { rowOrder: [{ kind: "recent", key: "recent" }], visibleCount: 7 },
        4,
      );
      expect(migrated).toEqual({ rowOrder: null, visibleCount: 3 });
    });

    it("laisse passer un état déjà en v5", () => {
      const migrate = useHomeStore.persist.getOptions().migrate;
      const v5State = {
        rowOrder: [{ kind: "tag", id: 1, slug: "action", title: "Action", key: "tag:1" }],
        visibleCount: 3,
      };
      expect(migrate?.(v5State, 5)).toEqual(v5State);
    });
  });
});
