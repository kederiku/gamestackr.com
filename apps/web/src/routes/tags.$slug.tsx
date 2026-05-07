import { useParams } from "react-router";
import { useGamesByTag, useTag } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";

export default function TagHubRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: tag, isLoading: isTagLoading, isError } = useTag(slug);
  const { data: gamesData, isLoading: isGamesLoading } = useGamesByTag(tag?.id);

  return (
    <TaxonomyHubPage
      slug={slug ?? ""}
      taxonomyKind="tags"
      name={tag?.name}
      description={tag?.description}
      gamesCount={tag?.games_count}
      games={gamesData?.results ?? []}
      isLoading={isTagLoading || isGamesLoading}
      isError={isError}
    />
  );
}
