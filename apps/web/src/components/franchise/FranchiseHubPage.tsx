import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { PackageX } from "lucide-react";
import { Link } from "react-router";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { QueryError } from "@/components/QueryError";
import { CatalogSkeleton } from "@/components/taxonomy/CatalogSkeleton";
import { EntityHeader } from "@/components/taxonomy/EntityHeader";
import { TaxonomyGames, type TaxonomyGamesQuery } from "@/components/taxonomy/TaxonomyGames";

type FranchiseDetail = components["schemas"]["FranchiseDetail"];

interface FranchiseHubPageProps {
  /** Slug courant — sert au canonical URL et au schema JSON-LD. */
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
    return <CatalogSkeleton />;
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

  // Calcul "années d'histoire" : last - first si les 2 sont présents. Si
  // identiques (single-year), on omet (rien à dire). Sinon ça enrichit le
  // sous-titre avec un signal de longévité.
  const yearsSpan =
    firstYear != null && lastYear != null && lastYear > firstYear ? lastYear - firstYear : null;

  const yearRangeLabel = formatYearRange(firstYear, lastYear);

  return (
    <div className="page-shell pb-12">
      {/* Head + JSON-LD (CollectionPage + BreadcrumbList) émis au build via le
          `meta` export de la route franchises.$slug. */}
      <Breadcrumbs items={breadcrumbs} />

      <div className="pt-2 pb-5 sm:pt-5 sm:pb-7">
        <EntityHeader name={name}>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-meta">
            {gamesCount > 0 ? (
              <span className="tabular-nums">
                {gamesCount} {pluralize(gamesCount, "jeu", "jeux")}
              </span>
            ) : null}
            {yearsSpan ? (
              <>
                {gamesCount > 0 ? <Dot /> : null}
                <span className="tabular-nums">
                  {yearsSpan} {pluralize(yearsSpan, "année")} d'histoire
                </span>
              </>
            ) : null}
            {yearRangeLabel ? (
              <>
                {gamesCount > 0 || yearsSpan ? <Dot /> : null}
                <span className="tabular-nums text-accent">{yearRangeLabel}</span>
              </>
            ) : null}
          </div>

          {description && description.trim().length > 0 ? (
            <p className="mt-4 max-w-prose text-text-muted leading-relaxed">{description}</p>
          ) : null}
        </EntityHeader>
      </div>
      <section className="border-bg-divider border-t pt-6">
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

function Dot() {
  return (
    <span aria-hidden="true" className="text-text-faint">
      ·
    </span>
  );
}

/** Formate "1987 → 2024" / "Depuis 1987" / "Jusqu'à 2024" / null selon les
 *  valeurs présentes. Single-year ne s'affiche pas (le yearsSpan suffit). */
function formatYearRange(first: number | null, last: number | null): string | null {
  if (first == null && last == null) return null;
  if (first != null && last != null) {
    if (first === last) return String(first);
    return `${first} → ${last}`;
  }
  if (first != null) return `Depuis ${first}`;
  return last != null ? `Jusqu'à ${last}` : null;
}
