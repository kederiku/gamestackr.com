import { pluralize } from "@gamestackr/utils";
import { type LucideIcon, PackageX } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { QueryError } from "@/components/QueryError";
import { CatalogHeading } from "@/components/taxonomy/CatalogHeading";
import { CatalogSkeleton } from "@/components/taxonomy/CatalogSkeleton";
import { TaxonomyGames, type TaxonomyGamesQuery } from "@/components/taxonomy/TaxonomyGames";
import { KIND_INDEX_LABELS, type TaxonomyKind } from "@/lib/taxonomyHub";

interface TaxonomyHubPageProps {
  icon: LucideIcon;
  /** Type d'entité — utilisé pour le path de breadcrumb intermédiaire et le label. */
  taxonomyKind: TaxonomyKind;
  /** Le nom affiché en H1 et title. */
  name: string | undefined;
  /** Description optionnelle (champ `description` du modèle ou copy custom). */
  description?: string | null;
  /** Compteur affiché sous le titre — "52 jeux", "3 jeux", etc. */
  gamesCount?: number;
  /** Subtitle alternatif si on veut surcharger le compteur (ex: "Studio basé à Tokyo"). */
  subtitle?: string;
  gamesQuery: TaxonomyGamesQuery;
  /** États du fetch parent (entité taxonomy). */
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  /** Slot pour ajouter un bloc custom (ex: avatar studio, drapeau plateforme). */
  headerExtra?: ReactNode;
}

export function TaxonomyHubPage({
  icon,
  taxonomyKind,
  name,
  description,
  gamesCount,
  subtitle,
  gamesQuery,
  isLoading,
  isError,
  onRetry,
  headerExtra,
}: TaxonomyHubPageProps) {
  const indexLabel = KIND_INDEX_LABELS[taxonomyKind];
  // Head/canonical + JSON-LD (CollectionPage + BreadcrumbList) sont émis AU BUILD
  // via le `meta` export de chaque route hub (cf. `taxonomyHubMeta`).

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
        title="Page introuvable"
        description="Cette catégorie n'existe pas ou a été retirée."
        action={
          <Link className="action-secondary" to={`/${taxonomyKind}`}>
            Retour · {indexLabel}
          </Link>
        }
        fullHeight
      />
    );
  }

  const breadcrumbs: BreadcrumbItem[] = [
    { name: "Accueil", path: "/" },
    { name: "Catalogue", path: "/browse" },
    { name: indexLabel, path: `/${taxonomyKind}` },
    { name },
  ];

  return (
    <div className="pb-12">
      {/* Head + JSON-LD (CollectionPage + BreadcrumbList) émis AU BUILD via le
          `meta` export de chaque route hub (cf. `taxonomyHubMeta`). */}
      <Breadcrumbs className="page-shell" items={breadcrumbs} />
      <CatalogHeading
        icon={icon}
        title={name}
        description={description}
        metadata={
          subtitle ||
          (gamesCount !== undefined
            ? `${gamesCount} ${pluralize(gamesCount, "jeu", "jeux")}`
            : null)
        }
      >
        {headerExtra}
      </CatalogHeading>
      <section aria-label="Jeux" className="page-shell">
        <TaxonomyGames
          query={gamesQuery}
          total={gamesCount}
          emptyDescription="Cette catégorie ne contient pas encore de jeu."
        />
      </section>
    </div>
  );
}
