import { useParams } from "react-router";
import { useGamesByPlatform, usePlatform } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";

export default function PlatformHubRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: platform, isLoading: isPlatformLoading, isError } = usePlatform(slug);
  const { data: gamesData, isLoading: isGamesLoading } = useGamesByPlatform(platform?.id);

  // Subtitle riche : constructeur + année. Décrit la plateforme sans dépendre
  // d'une description manuelle (pas de champ `description` sur Platform).
  const subtitleParts: string[] = [];
  if (platform?.manufacturer) subtitleParts.push(platform.manufacturer.name);
  if (platform?.release_year) subtitleParts.push(`sortie ${platform.release_year}`);
  if (platform?.games_count !== undefined) {
    subtitleParts.push(`${platform.games_count} jeu${platform.games_count > 1 ? "x" : ""}`);
  }

  return (
    <TaxonomyHubPage
      slug={slug ?? ""}
      taxonomyKind="platforms"
      name={platform?.name}
      // Pas de description sur Platform (pas de champ TextField). Subtitle
      // se charge des metadata factuelles.
      subtitle={subtitleParts.length > 0 ? subtitleParts.join(" · ") : undefined}
      gamesCount={platform?.games_count}
      games={gamesData?.results ?? []}
      isLoading={isPlatformLoading || isGamesLoading}
      isError={isError}
    />
  );
}
