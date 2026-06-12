import { Redirect, useLocalSearchParams } from "expo-router";
import { api } from "@/api/queries";
import { TaxonomyHubScreen } from "@/components/TaxonomyHubScreen";

export default function GenreHubScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  // Hooks toujours appelés dans le même ordre — Redirect doit venir APRÈS.
  // useGenre tolère undefined (query disabled), donc on lui passe `slug || undefined`
  // pour éviter un fetch sur une string vide pendant la frame de redirect.
  const { data: genre, isLoading: isGenreLoading, isError } = api.useGenre(slug || undefined);
  const {
    data: gamesData,
    isLoading: isGamesLoading,
    isError: isGamesError,
    refetch: refetchGames,
  } = api.useGamesByGenre(genre?.id);

  // Deep link /genres/ ou /genres/undefined → rebond sur l'index plutôt que
  // d'afficher une erreur générique "introuvable".
  if (!slug) return <Redirect href="/(app)/genres" />;

  return (
    <TaxonomyHubScreen
      taxonomyKind="genres"
      name={genre?.name}
      description={genre?.description}
      gamesCount={genre?.games_count}
      games={gamesData?.results ?? []}
      isLoading={isGenreLoading || isGamesLoading}
      isError={isError}
      gamesError={isGamesError}
      onRetryGames={() => refetchGames()}
    />
  );
}
