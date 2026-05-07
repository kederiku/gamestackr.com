import { useParams } from "react-router";
import { useGamesByGenre, useGenre } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";

export default function GenreHubRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: genre, isLoading: isGenreLoading, isError } = useGenre(slug);
  const { data: gamesData, isLoading: isGamesLoading } = useGamesByGenre(genre?.id);

  return (
    <TaxonomyHubPage
      slug={slug ?? ""}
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
