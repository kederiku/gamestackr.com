import type { Game } from "@gamestackr/api-client";
import { pluralize } from "@gamestackr/utils";
import { PackageX } from "lucide-react";
import type { ReactNode } from "react";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { CatalogHeading } from "@/components/taxonomy/CatalogHeading";
import { TaxonomyGames } from "@/components/taxonomy/TaxonomyGames";
import { KIND_INDEX_LABELS, type TaxonomyKind } from "@/lib/taxonomyHub";

interface TaxonomyHubPageProps {
  /** Slug courant (utilisé pour le rendu ; head/canonical gérés par le `meta` de route). */
  slug: string;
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
  /** Liste des jeux à afficher. */
  games: Game[];
  /** États du fetch parent (entité taxonomy). */
  isLoading: boolean;
  isError: boolean;
  /** Erreur du fetch secondaire (jeux de la taxonomy) — affiche un état
   *  d'erreur dans la section jeux au lieu d'un "aucun jeu" trompeur. */
  gamesError?: boolean;
  /** Slot pour ajouter un bloc custom (ex: avatar studio, drapeau plateforme). */
  headerExtra?: ReactNode;
}

export function TaxonomyHubPage({
  taxonomyKind,
  name,
  description,
  gamesCount,
  subtitle,
  games,
  isLoading,
  isError,
  gamesError = false,
  headerExtra,
}: TaxonomyHubPageProps) {
  const indexLabel = KIND_INDEX_LABELS[taxonomyKind];
  // Head/canonical + JSON-LD (CollectionPage + BreadcrumbList) sont émis AU BUILD
  // via le `meta` export de chaque route hub (cf. `taxonomyHubMeta`).

  if (isLoading) {
    return <LoadingSpinner size="lg" fullHeight />;
  }

  if (isError || !name) {
    return (
      <EmptyState
        icon={PackageX}
        title="Page introuvable"
        description="Cette catégorie n'existe pas ou a été retirée."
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
          games={games}
          isError={gamesError}
          emptyDescription="Cette catégorie ne contient pas encore de jeu."
        />
      </section>
    </div>
  );
}
