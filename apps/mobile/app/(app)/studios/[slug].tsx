import { Image } from "expo-image";
import { Redirect, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { api } from "@/api/queries";
import { TaxonomyHubScreen } from "@/components/TaxonomyHubScreen";
import { ExternalLinkPill } from "@/components/taxonomy/ExternalLinkPill";
import { InitialBadge } from "@/components/taxonomy/InitialBadge";
import { StudioStatBanner } from "@/components/taxonomy/StudioStatBanner";
import { buildStudioMetaLine } from "@/components/taxonomy/taxonomyMeta";
import { ReportButton } from "@/feedback/ReportButton";

/** /studios/<slug> — l'URL publique. Backend appelle ça `Company` (modèle
 * unique pour développeurs ET éditeurs), mais "studio" parle plus aux users.
 *
 * Hub enrichi (scope pragmatique vs la fiche éditoriale web) : on reste dans
 * l'architecture TaxonomyHubScreen via ses slots — logo/initiale en
 * headerExtra, meta-line « Pays · Depuis 1986 » en subtitle, et heroFooter
 * composé (lien Site officiel + stats dev/édité + signalement). La refonte
 * complète type web (timeline d'events, filtres par rôle/décennie, studios
 * liés) n'est PAS portée — disproportionnée pour la v1 mobile. */
export default function StudioHubScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: company, isLoading: isCompanyLoading, isError } = api.useCompany(slug || undefined);
  const {
    data: gamesData,
    isLoading: isGamesLoading,
    isError: isGamesError,
    refetch: refetchGames,
  } = api.useGamesByCompany(company?.id);

  if (!slug) return <Redirect href="/(app)/studios" />;

  // CTA « Site officiel » si un external_link OFFICIAL existe (parité avec le
  // CTA du StudioHero web).
  const officialUrl = company?.external_links?.find((l) => l.kind === "OFFICIAL")?.url;

  return (
    <TaxonomyHubScreen
      taxonomyKind="studios"
      name={company?.name}
      description={company?.description}
      gamesCount={company?.games_count}
      subtitle={company ? buildStudioMetaLine(company) : undefined}
      games={gamesData?.results ?? []}
      isLoading={isCompanyLoading || isGamesLoading}
      isError={isError}
      gamesError={isGamesError}
      onRetryGames={() => refetchGames()}
      headerExtra={
        company ? (
          company.logo_url ? (
            <View
              className="items-center justify-center overflow-hidden rounded-2xl bg-bg-elevated"
              style={{ width: 72, height: 72 }}
            >
              <Image
                source={{ uri: company.logo_url }}
                style={{ width: 56, height: 56 }}
                contentFit="contain"
                accessibilityLabel={`Logo ${company.name}`}
              />
            </View>
          ) : (
            <InitialBadge name={company.name} size={72} />
          )
        ) : undefined
      }
      heroFooter={
        company ? (
          <View className="gap-4">
            {officialUrl ? <ExternalLinkPill label="Site officiel" url={officialUrl} /> : null}
            <StudioStatBanner company={company} />
            <ReportButton target={{ kind: "company", id: company.id, label: company.name }} />
          </View>
        ) : undefined
      }
    />
  );
}
