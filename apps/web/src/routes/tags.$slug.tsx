import { useParams } from "react-router";
import { useGamesByTag, useTag } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";

/**
 * Page hub d'un tag `/tags/:slug` — fiche tag + jeux associés.
 *
 * WHY : page indexable par slug pour capturer le trafic long-tail. Les tags
 *   étant transversaux et descriptifs (Co-op, Souls-like, Roguelike,
 *   Open World, Multiplayer…), ces pages répondent à des requêtes
 *   spécifiques type "jeux souls-like 2024" ou "meilleurs co-op". Le SEO
 *   sur les tags est généralement plus accessible que sur les noms de
 *   jeux populaires (concurrence faible vs articles de presse).
 * STRUCTURE :
 *   - Cascade `useTag(slug)` → `useGamesByTag(tag.id)`
 *   - Délégation à `TaxonomyHubPage` avec `taxonomyKind="tags"`
 * DEPS : `useTag`, `useGamesByTag` (TanStack), composant générique
 *   `TaxonomyHubPage`.
 */
export default function TagHubRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: tag, isLoading: isTagLoading, isError } = useTag(slug);
  const {
    data: gamesData,
    isLoading: isGamesLoading,
    isError: isGamesError,
  } = useGamesByTag(tag?.id);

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
      gamesError={isGamesError}
    />
  );
}
