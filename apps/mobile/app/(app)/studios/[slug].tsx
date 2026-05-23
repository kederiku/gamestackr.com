import { Redirect, useLocalSearchParams } from "expo-router";
import { useCompany, useGamesByCompany } from "@/api/queries";
import { TaxonomyHubScreen } from "@/components/TaxonomyHubScreen";

/** /studios/<slug> — l'URL publique. Backend appelle ça `Company` (modèle
 * unique pour développeurs ET éditeurs), mais "studio" parle plus aux users. */
export default function StudioHubScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: company, isLoading: isCompanyLoading, isError } = useCompany(slug || undefined);
  const { data: gamesData, isLoading: isGamesLoading } = useGamesByCompany(company?.id);

  if (!slug) return <Redirect href="/(app)/studios" />;

  return (
    <TaxonomyHubScreen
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
