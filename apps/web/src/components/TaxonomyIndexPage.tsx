import { pluralize } from "@gamestackr/utils";
import { ArrowUpRight, PackageX } from "lucide-react";
import { Link } from "react-router";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { CatalogHeading } from "@/components/taxonomy/CatalogHeading";
import { KIND_INDEX_LABELS } from "@/lib/taxonomyHub";

interface TaxonomyEntry {
  id: number;
  name: string;
  slug?: string;
}

interface TaxonomyIndexPageProps {
  /** Type d'entité — pilote breadcrumb, title, path des liens. */
  taxonomyKind: "genres" | "franchises" | "tags" | "studios";
  /** Liste alphabétiquement triable des entités. */
  items: TaxonomyEntry[] | undefined;
  isLoading: boolean;
  isError: boolean;
}

export function TaxonomyIndexPage({
  taxonomyKind,
  items,
  isLoading,
  isError,
}: TaxonomyIndexPageProps) {
  const pluralLabel = KIND_INDEX_LABELS[taxonomyKind];

  // Head/canonical + JSON-LD (CollectionPage + BreadcrumbList) émis AU BUILD via
  // le `meta` export de chaque route index (cf. `taxonomyIndexMeta`).

  const breadcrumbs: BreadcrumbItem[] = [{ name: "Accueil", path: "/" }, { name: pluralLabel }];

  if (isLoading) {
    return <LoadingSpinner size="lg" fullHeight />;
  }

  if (isError) {
    return (
      <EmptyState
        icon={PackageX}
        title="Erreur de chargement"
        description={`Impossible de charger la liste des ${pluralLabel.toLowerCase()}.`}
        fullHeight
      />
    );
  }

  // Tri alphabétique côté client (les API listent déjà par `?ordering=name`,
  // mais on s'assure pour les locales avec accents). On filtre les entrées
  // sans slug (sécurité — slug auto-géré côté API mais le typage l'a optionnel).
  const sorted = (items ?? [])
    .filter((it): it is TaxonomyEntry & { slug: string } => Boolean(it.slug))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));

  return (
    <div className="pb-12">
      {/* Head + JSON-LD (CollectionPage + BreadcrumbList) émis au build via le
          `meta` export de chaque route index (cf. `taxonomyIndexMeta`). */}
      <Breadcrumbs className="page-shell" items={breadcrumbs} />

      <CatalogHeading
        title={pluralLabel}
        metadata={
          <>
            {sorted.length} {pluralize(sorted.length, "entrée")}
          </>
        }
      />
      <section className="page-shell">
        {sorted.length === 0 ? (
          <EmptyState
            icon={PackageX}
            title="Aucune entrée"
            description={`Pas encore de ${pluralLabel.toLowerCase()} référencé.`}
          />
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {sorted.map((it) => (
              <li key={it.id}>
                <Link
                  to={`/${taxonomyKind}/${it.slug}`}
                  className="card-interactive group flex h-full min-h-14 items-center justify-between gap-3 px-4 py-3 wrap-anywhere font-medium text-sm hover:text-accent sm:text-base"
                >
                  {it.name}
                  <ArrowUpRight
                    size={17}
                    aria-hidden="true"
                    className="shrink-0 text-text-dim group-hover:text-accent"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
