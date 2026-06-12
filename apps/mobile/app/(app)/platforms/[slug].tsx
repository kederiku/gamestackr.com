import { Redirect, useLocalSearchParams } from "expo-router";
import { api } from "@/api/queries";
import { TaxonomyHubScreen } from "@/components/TaxonomyHubScreen";

export default function PlatformHubScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const {
    data: platform,
    isLoading: isPlatformLoading,
    isError,
  } = api.usePlatform(slug || undefined);
  const {
    data: gamesData,
    isLoading: isGamesLoading,
    isError: isGamesError,
    refetch: refetchGames,
  } = api.useGamesByPlatform(platform?.id);

  // Subtitle factuel : constructeur · année de sortie · n jeux. Pas de
  // description sur Platform (pas de TextField backend).
  const subtitleParts: string[] = [];
  if (platform?.manufacturer) subtitleParts.push(platform.manufacturer.name);
  if (platform?.release_year) subtitleParts.push(`sortie ${platform.release_year}`);
  if (platform?.games_count !== undefined) {
    subtitleParts.push(`${platform.games_count} jeu${platform.games_count > 1 ? "x" : ""}`);
  }

  if (!slug) return <Redirect href="/(app)/platforms" />;

  return (
    <TaxonomyHubScreen
      taxonomyKind="platforms"
      name={platform?.name}
      subtitle={subtitleParts.length > 0 ? subtitleParts.join(" · ") : undefined}
      gamesCount={platform?.games_count}
      games={gamesData?.results ?? []}
      isLoading={isPlatformLoading || isGamesLoading}
      isError={isError}
      gamesError={isGamesError}
      onRetryGames={() => refetchGames()}
    />
  );
}
