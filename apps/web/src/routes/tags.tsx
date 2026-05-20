import { useTags } from "@/api/queries";
import { TaxonomyIndexPage } from "@/components/TaxonomyIndexPage";

/**
 * Page d'index des tags `/tags` — wrapper data + délégation générique.
 *
 * WHY : layout générique pills (alpha plat). Les tags sont des labels
 *   transversaux (Co-op, Souls-like, Roguelike, Open World, Multiplayer,
 *   Indie…) qui s'appliquent à de multiples genres. Contrairement aux
 *   genres qui sont mutuellement exclusifs en gros (un jeu est RPG OU
 *   Action), les tags se cumulent (un jeu peut être Open World + RPG +
 *   Multiplayer). L'alpha plat reste lisible même avec 50+ tags car la
 *   structure UX est familière (steam tags / itch.io tags).
 * STRUCTURE : route minimale → fetch via `useTags()` → délégation à
 *   `TaxonomyIndexPage` avec `taxonomyKind="tags"`.
 * DEPS : `useTags()` (TanStack Query, cache long catalog), composant
 *   générique `TaxonomyIndexPage`.
 */
export default function TagsIndexRoute() {
  const { data, isLoading, isError } = useTags();
  return (
    <TaxonomyIndexPage
      taxonomyKind="tags"
      items={data}
      isLoading={isLoading}
      isError={isError}
    />
  );
}
