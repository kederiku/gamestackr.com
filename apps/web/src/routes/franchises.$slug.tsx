import { useParams } from "react-router";
import { useFranchise, useGamesByFranchise } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";

/**
 * Page hub d'une franchise `/franchises/:slug` — fiche franchise + jeux associés.
 *
 * WHY : page indexable par slug pour le maillage SEO interne (ex:
 *   `/franchises/the-witcher`, `/franchises/final-fantasy`,
 *   `/franchises/dark-souls`). Linké aussi depuis :
 *   - Le breadcrumb des pages jeu (`games.$slug` insère la franchise
 *     entre `/browse` et le jeu pour le maillage SEO)
 *   - Le CTA "Découvrir la franchise" du hero des pages jeu
 *   - L'index `/franchises`
 *   Cette triangulation interne renforce le SEO local + facilite la
 *   navigation utilisateur.
 * STRUCTURE :
 *   - Cascade `useFranchise(slug)` → `useGamesByFranchise(franchise.id)`
 *   - Délégation à `TaxonomyHubPage` avec `taxonomyKind="franchises"`
 * DEPS : `useFranchise`, `useGamesByFranchise` (TanStack), composant
 *   générique `TaxonomyHubPage`.
 */
export default function FranchiseHubRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: franchise, isLoading: isFranchiseLoading, isError } = useFranchise(slug);
  const { data: gamesData, isLoading: isGamesLoading } = useGamesByFranchise(franchise?.id);

  return (
    <TaxonomyHubPage
      slug={slug ?? ""}
      taxonomyKind="franchises"
      name={franchise?.name}
      description={franchise?.description}
      gamesCount={franchise?.games_count}
      games={gamesData?.results ?? []}
      isLoading={isFranchiseLoading || isGamesLoading}
      isError={isError}
    />
  );
}
