import { useParams } from "react-router";
import { useAgeRating, useGamesByAgeRating } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";

export default function AgeRatingHubRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: rating, isLoading: isRatingLoading, isError } = useAgeRating(slug);
  const { data: gamesData, isLoading: isGamesLoading } = useGamesByAgeRating(rating?.id);

  // H1 = label complet (ex: "PEGI 18", "Mature 17+"), subtitle = organisme
  // + compteur ("PEGI · 52 jeux"). L'organisme préfixe le label dans certains
  // affichages backend mais le label DRF le contient déjà ; on évite la
  // duplication en mettant l'organisme uniquement en sous-titre.
  const subtitleParts: string[] = [];
  if (rating?.organization) subtitleParts.push(rating.organization.code);
  if (rating?.games_count !== undefined) {
    subtitleParts.push(`${rating.games_count} jeu${rating.games_count > 1 ? "x" : ""}`);
  }

  return (
    <TaxonomyHubPage
      slug={slug ?? ""}
      taxonomyKind="age-ratings"
      name={rating?.label}
      description={rating?.description}
      subtitle={subtitleParts.length > 0 ? subtitleParts.join(" · ") : undefined}
      gamesCount={rating?.games_count}
      games={gamesData?.results ?? []}
      isLoading={isRatingLoading || isGamesLoading}
      isError={isError}
    />
  );
}
