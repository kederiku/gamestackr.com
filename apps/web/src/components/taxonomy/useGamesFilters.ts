import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import type { GamesSort } from "./GamesToolbar";

/** Le retour depuis un jeu retrouve la sélection sans ajouter une entrée par frappe. */
export function useGamesFilters(single: boolean, defaultSort: GamesSort) {
  const [params, setParams] = useSearchParams();
  // Deux gestes rapides peuvent précéder le rendu de la première navigation.
  // Construire alors la seconde adresse à partir du dernier choix demandé.
  const pending = useRef(params);
  useEffect(() => {
    pending.current = params;
  }, [params]);
  const update = useCallback(
    (
      changes: Partial<
        Record<"role" | "sort" | "decade" | "search" | "category" | "view", string | null>
      >,
    ) => {
      const next = new URLSearchParams(pending.current);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      if (next.toString() !== pending.current.toString()) {
        pending.current = next;
        setParams(next, { replace: true, preventScrollReset: true });
      }
    },
    [setParams],
  );

  const search = single ? "" : (params.get("search") ?? "").trim();
  // Une navigation peut rouvrir la même fiche sans démonter la barre de recherche.
  const [input, setInput] = useState(search);
  useEffect(() => {
    setInput((value) => (value.trim() === search ? value : search));
  }, [search]);
  useEffect(() => {
    if (single || search === input.trim()) return;
    const timer = setTimeout(() => update({ search: input.trim() }), 250);
    return () => clearTimeout(timer);
  }, [input, search, single, update]);

  const ordering = params.get("sort");
  return {
    input,
    setInput,
    search,
    update,
    params,
    sort:
      ordering === "oldest" || ordering === "alpha" || ordering === "recent"
        ? ordering
        : defaultSort,
  } as const;
}
