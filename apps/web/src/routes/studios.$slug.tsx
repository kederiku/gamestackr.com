import { useParams } from "react-router";
import { useCompany, useGamesByCompany } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";

/** /studios/<slug> est l'URL publique. Backend appelle ça `Company` (modèle
 * unique pour développeurs ET éditeurs), mais "studio" parle plus aux users. */
export default function StudioHubRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: company, isLoading: isCompanyLoading, isError } = useCompany(slug);
  const { data: gamesData, isLoading: isGamesLoading } = useGamesByCompany(company?.id);

  return (
    <TaxonomyHubPage
      slug={slug ?? ""}
      taxonomyKind="studios"
      name={company?.name}
      description={company?.description}
      gamesCount={company?.games_count}
      games={gamesData?.results ?? []}
      isLoading={isCompanyLoading || isGamesLoading}
      isError={isError}
    />
  );
}
