import { useHomeStore } from "@/home/store";

describe("useHomeStore", () => {
  beforeEach(() => {
    // Reset l'état entre tests. Le persist middleware ne ré-hydrate pas
    // pendant les tests (AsyncStorage mocké renvoie null), donc setState
    // suffit.
    useHomeStore.setState({ rowOrder: null, visibleCount: 3 });
  });

  describe("generate", () => {
    it("populates rowOrder avec 'recent' + tags shufflés", () => {
      useHomeStore.getState().generate([
        { id: 1, name: "Action" },
        { id: 2, name: "RPG" },
      ]);
      const { rowOrder } = useHomeStore.getState();
      expect(rowOrder).toHaveLength(3);
      expect(rowOrder?.[0]).toEqual({ kind: "recent", key: "recent" });
      const tagIds = rowOrder?.slice(1).map((r) => (r.kind === "tag" ? r.id : null)) ?? [];
      expect(tagIds.sort()).toEqual([1, 2]);
    });

    it("génère toujours la row 'recent' même sans tags", () => {
      useHomeStore.getState().generate([]);
      const { rowOrder } = useHomeStore.getState();
      expect(rowOrder).toEqual([{ kind: "recent", key: "recent" }]);
    });

    it("reset visibleCount à INITIAL_VISIBLE (3) après generate", () => {
      useHomeStore.setState({ visibleCount: 100 });
      useHomeStore.getState().generate([{ id: 1, name: "Action" }]);
      expect(useHomeStore.getState().visibleCount).toBe(3);
    });
  });

  describe("loadMore", () => {
    it("incrémente visibleCount de 4 jusqu'à rowOrder.length", () => {
      useHomeStore
        .getState()
        .generate(Array.from({ length: 10 }, (_, i) => ({ id: i, name: `Tag${i}` })));
      // 1 recent + 10 tags = 11 rows
      expect(useHomeStore.getState().visibleCount).toBe(3);
      useHomeStore.getState().loadMore();
      expect(useHomeStore.getState().visibleCount).toBe(7);
      useHomeStore.getState().loadMore();
      expect(useHomeStore.getState().visibleCount).toBe(11);
      // Cap à rowOrder.length, pas au-delà.
      useHomeStore.getState().loadMore();
      expect(useHomeStore.getState().visibleCount).toBe(11);
    });

    it("no-op si rowOrder est null", () => {
      useHomeStore.setState({ rowOrder: null, visibleCount: 3 });
      useHomeStore.getState().loadMore();
      expect(useHomeStore.getState().visibleCount).toBe(3);
    });
  });

  describe("reset", () => {
    it("clear rowOrder à null et visibleCount à INITIAL_VISIBLE", () => {
      useHomeStore.getState().generate([{ id: 1, name: "Action" }]);
      useHomeStore.setState({ visibleCount: 10 });
      useHomeStore.getState().reset();
      const state = useHomeStore.getState();
      expect(state.rowOrder).toBeNull();
      expect(state.visibleCount).toBe(3);
    });
  });

  describe("hasMore", () => {
    it("true tant que visibleCount < rowOrder.length", () => {
      useHomeStore
        .getState()
        .generate(Array.from({ length: 10 }, (_, i) => ({ id: i, name: `Tag${i}` })));
      expect(useHomeStore.getState().hasMore()).toBe(true);
      useHomeStore.setState({ visibleCount: 11 });
      expect(useHomeStore.getState().hasMore()).toBe(false);
    });

    it("false si rowOrder est null", () => {
      useHomeStore.setState({ rowOrder: null });
      expect(useHomeStore.getState().hasMore()).toBe(false);
    });
  });
});
