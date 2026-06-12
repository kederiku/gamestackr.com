import { Redirect, useLocalSearchParams } from "expo-router";
import { api } from "@/api/queries";
import { TaxonomyHubScreen } from "@/components/TaxonomyHubScreen";
import { InitialBadge } from "@/components/taxonomy/InitialBadge";
import { buildFranchiseMetaLine } from "@/components/taxonomy/taxonomyMeta";

/** Hub franchise enrichi via les slots de TaxonomyHubScreen (parité avec la
 *  FranchiseHubPage web) : badge initiale gradient en headerExtra + meta-line
 *  « X jeux · Y années d'histoire · 1987 → 2024 » en subtitle (fallback
 *  compteur simple si la franchise n'a aucune info temporelle). */
export default function FranchiseHubScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const {
    data: franchise,
    isLoading: isFranchiseLoading,
    isError,
  } = api.useFranchise(slug || undefined);
  const {
    data: gamesData,
    isLoading: isGamesLoading,
    isError: isGamesError,
    refetch: refetchGames,
  } = api.useGamesByFranchise(franchise?.id);

  if (!slug) return <Redirect href="/(app)/franchises" />;

  return (
    <TaxonomyHubScreen
      taxonomyKind="franchises"
      name={franchise?.name}
      description={franchise?.description}
      gamesCount={franchise?.games_count}
      subtitle={franchise ? buildFranchiseMetaLine(franchise) : undefined}
      games={gamesData?.results ?? []}
      isLoading={isFranchiseLoading || isGamesLoading}
      isError={isError}
      gamesError={isGamesError}
      onRetryGames={() => refetchGames()}
      headerExtra={franchise ? <InitialBadge name={franchise.name} size={72} /> : undefined}
    />
  );
}
