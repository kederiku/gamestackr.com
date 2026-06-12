import { Redirect, useLocalSearchParams } from "expo-router";
import { api } from "@/api/queries";
import { TaxonomyHubScreen } from "@/components/TaxonomyHubScreen";

export default function AgeRatingHubScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: rating, isLoading: isRatingLoading, isError } = api.useAgeRating(slug || undefined);
  const {
    data: gamesData,
    isLoading: isGamesLoading,
    isError: isGamesError,
    refetch: refetchGames,
  } = api.useGamesByAgeRating(rating?.id);

  // Subtitle factuel : organisme + compteur (ex: "PEGI · 52 jeux"). Le label
  // (PEGI 18) est déjà en H1 — pas de duplication.
  const subtitleParts: string[] = [];
  if (rating?.organization) subtitleParts.push(rating.organization.code);
  if (rating?.games_count !== undefined) {
    subtitleParts.push(`${rating.games_count} jeu${rating.games_count > 1 ? "x" : ""}`);
  }

  if (!slug) return <Redirect href="/(app)/age-ratings" />;

  return (
    <TaxonomyHubScreen
      taxonomyKind="age-ratings"
      name={rating?.label}
      description={rating?.description}
      subtitle={subtitleParts.length > 0 ? subtitleParts.join(" · ") : undefined}
      gamesCount={rating?.games_count}
      games={gamesData?.results ?? []}
      isLoading={isRatingLoading || isGamesLoading}
      isError={isError}
      gamesError={isGamesError}
      onRetryGames={() => refetchGames()}
    />
  );
}
