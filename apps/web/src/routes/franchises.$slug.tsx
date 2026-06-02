import { useParams } from "react-router";
import { useFranchise, useGamesByFranchise } from "@/api/queries";
import { FranchiseHubPage } from "@/components/franchise/FranchiseHubPage";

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
 *   - Délégation à `FranchiseHubPage` (layout dédié, vs TaxonomyHubPage
 *     générique partagé avec genres/tags) — la franchise a une signature
 *     visuelle propre (badge gradient brand + frise temporelle) qui mérite
 *     un layout sur-mesure.
 * DEPS : `useFranchise`, `useGamesByFranchise` (TanStack), composant
 *   dédié `FranchiseHubPage`.
 */
export default function FranchiseHubRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: franchise, isLoading: isFranchiseLoading, isError } = useFranchise(slug);
  const {
    data: gamesData,
    isLoading: isGamesLoading,
    isError: isGamesError,
  } = useGamesByFranchise(franchise?.id);

  return (
    <FranchiseHubPage
      slug={slug ?? ""}
      franchise={franchise}
      games={gamesData?.results ?? []}
      isLoading={isFranchiseLoading || isGamesLoading}
      isError={isError}
      gamesError={isGamesError}
    />
  );
}
