import { Redirect, useLocalSearchParams } from "expo-router";
import { api } from "@/api/queries";
import { TaxonomyHubScreen } from "@/components/TaxonomyHubScreen";

export default function TagHubScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: tag, isLoading: isTagLoading, isError } = api.useTag(slug || undefined);
  const {
    data: gamesData,
    isLoading: isGamesLoading,
    isError: isGamesError,
    refetch: refetchGames,
  } = api.useGamesByTag(tag?.id);

  if (!slug) return <Redirect href="/(app)/tags" />;

  return (
    <TaxonomyHubScreen
      taxonomyKind="tags"
      name={tag?.name}
      description={tag?.description}
      gamesCount={tag?.games_count}
      games={gamesData?.results ?? []}
      isLoading={isTagLoading || isGamesLoading}
      isError={isError}
      gamesError={isGamesError}
      onRetryGames={() => refetchGames()}
    />
  );
}
