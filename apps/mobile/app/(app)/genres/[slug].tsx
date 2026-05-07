import { useLocalSearchParams } from "expo-router";
import { useGamesByGenre, useGenre } from "@/api/queries";
import { TaxonomyHubScreen } from "@/components/TaxonomyHubScreen";

export default function GenreHubScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: genre, isLoading: isGenreLoading, isError } = useGenre(slug);
  const { data: gamesData, isLoading: isGamesLoading } = useGamesByGenre(genre?.id);

  return (
    <TaxonomyHubScreen
      taxonomyKind="genres"
      name={genre?.name}
      description={genre?.description}
      gamesCount={genre?.games_count}
      games={gamesData?.results ?? []}
      isLoading={isGenreLoading || isGamesLoading}
      isError={isError}
    />
  );
}
