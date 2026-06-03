import { SITE_URL } from "@gamestackr/constants";
import { PackageX } from "lucide-react";
import { Link } from "react-router";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StructuredData } from "@/components/StructuredData";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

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

const KIND_PLURAL_LABELS: Record<TaxonomyIndexPageProps["taxonomyKind"], string> = {
  genres: "Genres",
  franchises: "Franchises",
  tags: "Tags",
  studios: "Studios",
};

const KIND_DESCRIPTIONS: Record<TaxonomyIndexPageProps["taxonomyKind"], string> = {
  genres: "Tous les genres de jeux disponibles sur Gamestackr.",
  franchises: "Toutes les franchises de jeux référencées sur Gamestackr.",
  tags: "Tous les tags utilisés pour classer les jeux du catalogue.",
  studios: "Tous les studios et éditeurs ayant au moins un jeu sur Gamestackr.",
};

/**
 * Page d'index générique pour une taxonomie — wrapper pills alpha plat.
 *
 * WHY : composant partagé par les routes `/genres`, `/franchises`, `/tags`.
 *   Ces 3 taxonomies ont la même UX (alphabétique plat) car elles ont peu
 *   de méta visuelle (pas de logo comme un studio, pas de hiérarchie comme
 *   les plateformes). Couvre 2 objectifs distincts :
 *   1. **UX power user** : découverte directe d'un genre/franchise/tag sans
 *      passer par une fiche jeu (raccourci pour les utilisateurs qui savent
 *      déjà ce qu'ils cherchent).
 *   2. **Maillage SEO** : 1 page indexable qui linke vers ~50-500 hub pages
 *      (`/genres/rpg`, `/franchises/the-witcher`, etc.). Google découvre
 *      toute la taxonomy en 1 click depuis l'index.
 *   3 taxonomies ont leur propre layout custom car alpha plat ne suffit pas :
 *     - `/studios` → `StudiosIndexPage` (top + A-Z avec logos)
 *     - `/platforms` → layout par constructeur (Sony, MS, Nintendo)
 *     - `/age-ratings` → layout par organisme (PEGI, ESRB, USK)
 * STRUCTURE :
 *   - StructuredData : CollectionPage + ItemList JSON-LD (rich results)
 *   - Breadcrumbs (Home → index)
 *   - Header h1 + description (libellés mappés par `KIND_*` constants)
 *   - Grille de pills cliquables (`<Link>` vers `/{kind}/{slug}`)
 *   - States : `LoadingSpinner` pendant load, `EmptyState` si erreur ou vide
 * DEPS :
 *   - Props : `taxonomyKind` ("genres" | "franchises" | "tags" | "studios"),
 *     `items`, `isLoading`, `isError`
 *   - Sous-composants : Breadcrumbs, EmptyState, LoadingSpinner, StructuredData
 *   - `useDocumentMeta` pour title + description SEO
 */
export function TaxonomyIndexPage({
  taxonomyKind,
  items,
  isLoading,
  isError,
}: TaxonomyIndexPageProps) {
  const pluralLabel = KIND_PLURAL_LABELS[taxonomyKind];
  const description = KIND_DESCRIPTIONS[taxonomyKind];
  const canonicalUrl = `${SITE_URL}/${taxonomyKind}`;

  useDocumentMeta({
    title: pluralLabel,
    description,
    canonicalUrl,
  });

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

  // ItemList JSON-LD : signale aux moteurs qu'on liste un ensemble structuré.
  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: pluralLabel,
    description,
    url: canonicalUrl,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: sorted.length,
      itemListElement: sorted.slice(0, 100).map((it, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE_URL}/${taxonomyKind}/${it.slug}`,
        name: it.name,
      })),
    },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbs.map((b, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: b.name,
      item: b.path ? `${SITE_URL}${b.path}` : canonicalUrl,
    })),
  };

  return (
    <div className="pb-12">
      <StructuredData data={collectionSchema} />
      <StructuredData data={breadcrumbSchema} />
      <Breadcrumbs items={breadcrumbs} />

      <header className="mx-auto max-w-[1680px] px-4 pt-6 pb-8 sm:px-6 lg:px-8">
        <h1 className="font-bold text-3xl text-text sm:text-4xl">{pluralLabel}</h1>
        <p className="mt-2 text-sm text-text-muted">{description}</p>
        <p className="mt-1 text-text-dim text-xs">
          {sorted.length} entrée{sorted.length > 1 ? "s" : ""}
        </p>
      </header>

      <section className="mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8">
        {sorted.length === 0 ? (
          <EmptyState
            icon={PackageX}
            title="Aucune entrée"
            description={`Pas encore de ${pluralLabel.toLowerCase()} référencé.`}
          />
        ) : (
          <ul className="flex flex-wrap gap-2">
            {sorted.map((it) => (
              <li key={it.id}>
                <Link
                  to={`/${taxonomyKind}/${it.slug}`}
                  className="inline-block rounded-pill bg-bg-chip px-3 py-1.5 font-medium text-sm text-text transition-colors hover:bg-bg-chip-active"
                >
                  {it.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
