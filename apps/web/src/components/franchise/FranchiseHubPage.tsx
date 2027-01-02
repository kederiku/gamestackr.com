import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { Gamepad2, History, PackageX } from "lucide-react";
import { Link } from "react-router";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { GameResultsSkeleton } from "@/components/GameResults";
import { QueryError } from "@/components/QueryError";
import { Skeleton } from "@/components/Skeleton";
import { EntityDescription, EntityPanorama } from "@/components/taxonomy/EntityHeader";
import { TaxonomyGames, type TaxonomyGamesQuery } from "@/components/taxonomy/TaxonomyGames";
import { ICON_SIZE } from "@/lib/icons";

type FranchiseDetail = components["schemas"]["FranchiseDetail"];

interface FranchiseHubPageProps {
  slug: string;
  /** Données franchise (chargées par la route). */
  franchise: FranchiseDetail | undefined;
  gamesQuery: TaxonomyGamesQuery;
  /** États du fetch parent (franchise). */
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
}

export function FranchiseHubPage({
  slug,
  franchise,
  gamesQuery,
  isLoading,
  isError,
  onRetry,
}: FranchiseHubPageProps) {
  const name = franchise?.name;
  const description = franchise?.description;
  const gamesCount = franchise?.games_count ?? 0;
  const firstYear = franchise?.first_release_year ?? null;
  const lastYear = franchise?.last_release_year ?? null;
  // Head/canonical + JSON-LD (CollectionPage + BreadcrumbList) émis AU BUILD via
  // le `meta` export de la route franchises.$slug (cf. `taxonomyHubMeta`).

  if (isLoading) {
    return (
      <div
        className="page-shell space-y-6 py-6"
        role="status"
        aria-label="Chargement de la franchise"
        aria-busy="true"
      >
        <Skeleton className="h-5 w-56 max-w-full" />
        <Skeleton className="h-40 rounded-modal sm:h-48" />
        <Skeleton className="h-11 w-64 max-w-full" />
        <div aria-hidden>
          <GameResultsSkeleton count={6} />
        </div>
      </div>
    );
  }

  if (!name && isError && onRetry) {
    return (
      <QueryError
        title="Erreur de chargement"
        description="Impossible de charger cette fiche pour le moment."
        onRetry={onRetry}
        fullHeight
      />
    );
  }
  if (!name) {
    return (
      <EmptyState
        icon={PackageX}
        title="Franchise introuvable"
        description="Cette franchise n'existe pas ou a été retirée du catalogue."
        action={
          <Link className="action-secondary" to="/franchises">
            Toutes les franchises
          </Link>
        }
        fullHeight
      />
    );
  }

  const breadcrumbs: BreadcrumbItem[] = [
    { name: "Accueil", path: "/" },
    { name: "Catalogue", path: "/browse" },
    { name: "Franchises", path: "/franchises" },
    { name },
  ];

  const games = gamesQuery.data?.results ?? [];
  const mainGames = games.filter((game) => game.category === "MAIN_GAME");
  const hasArtwork = (game: (typeof games)[number]) =>
    game.assets?.some((asset) => asset.image && ["HERO", "BANNER", "KEY_ART"].includes(asset.type));
  const artwork = mainGames.find(hasArtwork) ?? games.find(hasArtwork) ?? mainGames[0] ?? games[0];
  const yearsSpan =
    firstYear != null && lastYear != null && lastYear > firstYear ? lastYear - firstYear : null;
  const yearRangeLabel = formatYearRange(firstYear, lastYear);

  return (
    <div className="page-shell pb-12">
      <Breadcrumbs items={breadcrumbs} />
      <header className="relative isolate mt-2 mb-6 rounded-modal bg-bg-elevated sm:mt-5 sm:mb-8">
        <div className="flex min-h-40 flex-col justify-center px-5 py-7 wrap-anywhere sm:min-h-48 sm:p-8 md:w-3/4 lg:w-2/3 lg:px-10">
          <h1 className="h-display-xl text-balance">{name}</h1>
          {gamesCount > 0 || yearRangeLabel ? (
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-text-muted tabular-nums">
              {yearRangeLabel && (
                <span className="font-semibold text-accent">{yearRangeLabel}</span>
              )}
              {gamesCount > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Gamepad2 aria-hidden size={ICON_SIZE.sm} />
                  {gamesCount} {pluralize(gamesCount, "jeu", "jeux")}
                </span>
              )}
              {yearsSpan && (
                <span className="inline-flex items-center gap-1.5">
                  <History aria-hidden size={ICON_SIZE.sm} />
                  {yearsSpan} {pluralize(yearsSpan, "année")} d'histoire
                </span>
              )}
            </div>
          ) : null}
          {description?.trim() && (
            <div className="mt-4 max-w-prose">
              <EntityDescription key={slug} description={description} />
            </div>
          )}
        </div>
        <EntityPanorama slug={slug} game={artwork} />
      </header>
      <section>
        <h2 className="h-display-lg mb-5">
          Jeux de la franchise
          {gamesCount > 0 ? (
            <span className="ml-2 font-sans text-meta font-normal">({gamesCount})</span>
          ) : null}
        </h2>
        <TaxonomyGames
          query={gamesQuery}
          total={gamesCount}
          emptyDescription="Pas encore de jeu rattaché à cette franchise."
        />
      </section>
    </div>
  );
}

function formatYearRange(first: number | null, last: number | null): string | null {
  if (first == null && last == null) return null;
  if (first != null && last != null) {
    if (first === last) return String(first);
    return `${first} → ${last}`;
  }
  if (first != null) return `Depuis ${first}`;
  return last != null ? `Jusqu'à ${last}` : null;
}
