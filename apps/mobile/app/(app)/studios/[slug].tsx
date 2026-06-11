import { Redirect, useLocalSearchParams } from "expo-router";
import { api } from "@/api/queries";
import { TaxonomyHubScreen } from "@/components/TaxonomyHubScreen";
import { ReportButton } from "@/feedback/ReportButton";

/** /studios/<slug> — l'URL publique. Backend appelle ça `Company` (modèle
 * unique pour développeurs ET éditeurs), mais "studio" parle plus aux users. */
export default function StudioHubScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: company, isLoading: isCompanyLoading, isError } = api.useCompany(slug || undefined);
  const { data: gamesData, isLoading: isGamesLoading } = api.useGamesByCompany(company?.id);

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
      heroFooter={
        company ? (
          <ReportButton target={{ kind: "company", id: company.id, label: company.name }} />
        ) : undefined
      }
    />
  );
}
