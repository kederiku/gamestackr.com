import { useParams } from "react-router";
import { useGamesByPlatform, usePlatform } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";

/**
 * Page hub d'une plateforme `/platforms/:slug` — fiche plateforme + jeux associés.
 *
 * WHY : page indexable par slug pour le maillage SEO (ex:
 *   `/platforms/playstation-5`, `/platforms/nintendo-switch`,
 *   `/platforms/pc`). Particularité par rapport aux autres hubs taxonomies :
 *   pas de champ `description` sur le modèle `Platform` backend (les
 *   plateformes n'ont pas de bio comme un studio ou une franchise — ce sont
 *   des objets factuels). On synthétise donc un `subtitle` factuel à partir
 *   des méta : constructeur (Sony, Microsoft, Nintendo…) · année de sortie
 *   · nombre de jeux. Permet à l'utilisateur de situer la plateforme dans
 *   son contexte sans description textuelle.
 * STRUCTURE :
 *   - Cascade `usePlatform(slug)` → `useGamesByPlatform(platform.id)`
 *   - Synthèse `subtitleParts[]` : manufacturer.name (si présent) + release_year
 *     + count jeux pluralisé
 *   - Délégation à `TaxonomyHubPage` avec subtitle synthétisé (override le
 *     comportement default qui aurait construit "N jeux" uniquement)
 * DEPS : `usePlatform`, `useGamesByPlatform` (TanStack), composant générique
 *   `TaxonomyHubPage`.
 */
export default function PlatformHubRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: platform, isLoading: isPlatformLoading, isError } = usePlatform(slug);
  const {
    data: gamesData,
    isLoading: isGamesLoading,
    isError: isGamesError,
  } = useGamesByPlatform(platform?.id);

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
      gamesError={isGamesError}
    />
  );
}
