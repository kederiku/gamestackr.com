import { useFranchises } from "@/api/queries";
import { TaxonomyIndexPage } from "@/components/TaxonomyIndexPage";

/**
 * Page d'index des franchises `/franchises` — wrapper data + délégation générique.
 *
 * WHY : layout générique pills (alpha plat). Les franchises (The Witcher,
 *   Final Fantasy, Halo, God of War, Dark Souls…) marchent bien en alpha
 *   pour la découverte directe — l'utilisateur connaît typiquement le nom
 *   de la franchise qu'il cherche. Différence avec les genres : les
 *   franchises peuvent être nombreuses (100+) donc l'alpha plat avec scroll
 *   reste meilleur que des sections lettrées (sur 100 entrées, l'overhead
 *   visuel des sections n'apporte rien). Pas de hub vue riche comme
 *   `/studios` car les franchises n'ont pas de méta visuelle (logo, pays).
 * STRUCTURE : route minimale → fetch via `useFranchises()` → délégation à
 *   `TaxonomyIndexPage` avec `taxonomyKind="franchises"`.
 * DEPS : `useFranchises()` (TanStack Query, cache long catalog), composant
 *   générique `TaxonomyIndexPage`.
 */
export default function FranchisesIndexRoute() {
  const { data, isLoading, isError } = useFranchises();
  return (
    <TaxonomyIndexPage
      taxonomyKind="franchises"
      items={data}
      isLoading={isLoading}
      isError={isError}
    />
  );
}
