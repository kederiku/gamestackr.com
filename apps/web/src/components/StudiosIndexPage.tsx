import type { components } from "@gamestackr/api-types";
import { Building2, PackageX, Search, SearchX, Trophy } from "lucide-react";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StructuredData } from "@/components/StructuredData";
import { StudiosIndexLetterSection } from "@/components/studio/StudiosIndexLetterSection";
import { StudiosIndexTopCard } from "@/components/studio/StudiosIndexTopCard";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { useStudiosFilter } from "@/lib/useStudiosFilter";

type Company = components["schemas"]["Company"];

interface StudiosIndexPageProps {
  items: Company[] | undefined;
  isLoading: boolean;
  isError: boolean;
}

const SITE_URL = "https://gamestackr.com";
const TOP_COUNT = 12;
const DESCRIPTION =
  "Tous les studios et éditeurs ayant au moins un jeu sur Gamestackr. " +
  "Triés par défaut alphabétiquement, avec en tête les plus prolifiques.";

/**
 * Page d'index des studios — vue éditoriale riche (vs taxonomies génériques).
 *
 * WHY : remplace le rendu pills de `TaxonomyIndexPage` (utilisé par genres/
 *   franchises/tags) par une vue plus riche, car les studios méritent leur
 *   identité visuelle (logos, pays, années). Filtrage SEO-friendly : les
 *   cards non-matchées sont `hidden` (display:none) mais restent dans le
 *   DOM — Google les voit toujours pour le maillage interne.
 *   Orchestrateur léger après split Phase 4 — la logique métier vit dans
 *   `useStudiosFilter` (lib/) et les leaves sont dans `studio/` :
 *   `StudiosIndexTopCard`, `StudiosIndexListCard`, `StudiosIndexLetterSection`.
 * STRUCTURE :
 *   - StructuredData : CollectionPage + ItemList JSON-LD
 *   - Hero : h1 + intro + compteur + recherche client-side (deferred)
 *   - Section "Top studios" (top 12 par games_count) — masquée si recherche
 *     active ou trop peu de studios pour différencier
 *   - Section "Liste A-Z" : groupes lettrés (header sticky) + cards
 *     horizontales fines (logo 40×40 + nom + meta pays/année/jeux)
 *   - Empty state si zéro match du filtre search
 * DEPS :
 *   - Props : `items` (Company[]), `isLoading`, `isError` (depuis route)
 *   - `useStudiosFilter` (lib/) : toute la logique sort + group + match
 *   - Sous-composants : `StudiosIndexTopCard`, `StudiosIndexLetterSection`
 */
export function StudiosIndexPage({ items, isLoading, isError }: StudiosIndexPageProps) {
  const canonicalUrl = `${SITE_URL}/studios`;

  useDocumentMeta({
    title: "Studios",
    description: DESCRIPTION,
    canonicalUrl,
  });

  const breadcrumbs: BreadcrumbItem[] = [
    { name: "Accueil", path: "/" },
    { name: "Studios" },
  ];

  const {
    sorted,
    topStudios,
    grouped,
    matchesSearch,
    matchCount,
    showTopSection,
    searchInput,
    setSearchInput,
    deferredSearch,
  } = useStudiosFilter(items, TOP_COUNT);

  if (isLoading) {
    return <LoadingSpinner size="lg" fullHeight />;
  }

  if (isError) {
    return (
      <EmptyState
        icon={PackageX}
        title="Erreur de chargement"
        description="Impossible de charger la liste des studios."
        fullHeight
      />
    );
  }

  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Studios",
    description: DESCRIPTION,
    url: canonicalUrl,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: sorted.length,
      itemListElement: sorted.slice(0, 100).map((it, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE_URL}/studios/${it.slug}`,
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
    <div className="pb-16">
      <StructuredData data={collectionSchema} />
      <StructuredData data={breadcrumbSchema} />
      <Breadcrumbs items={breadcrumbs} />

      {/* Hero éditorial + search */}
      <header className="mx-auto max-w-7xl px-4 pt-6 pb-8 sm:px-6 lg:px-8">
        <h1 className="font-bold text-3xl text-text sm:text-4xl">Studios</h1>
        <p className="mt-3 max-w-2xl text-text-muted">{DESCRIPTION}</p>
        <p className="mt-1.5 text-text-dim text-xs tabular-nums">
          {sorted.length} studio{sorted.length > 1 ? "s" : ""} référencé
          {sorted.length > 1 ? "s" : ""}
        </p>

        <div className="relative mt-6 max-w-md">
          <Search
            size={16}
            strokeWidth={2}
            aria-hidden="true"
            className="-translate-y-1/2 absolute top-1/2 left-3 text-text-dim"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Rechercher un studio, un pays…"
            aria-label="Rechercher un studio"
            className="h-11 w-full rounded-pill border border-bg-divider/40 bg-bg-elevated/60 pr-4 pl-10 text-sm text-text placeholder:text-text-dim focus-visible:border-accent-to/60"
          />
        </div>

        {deferredSearch ? (
          <p className="mt-2 text-sm text-text-muted tabular-nums">
            {matchCount} résultat{matchCount > 1 ? "s" : ""} pour «&nbsp;{searchInput}&nbsp;»
          </p>
        ) : null}
      </header>

      {sorted.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Aucun studio"
          description="Pas encore de studio référencé sur Gamestackr."
        />
      ) : null}

      {/* Top studios — masqué quand l'utilisateur cherche (la grille A-Z
       *  suffit, le top n'apporte plus rien sur un sous-ensemble filtré)
       *  ET quand on a trop peu de studios pour différencier (cf. seuil
       *  showTopSection — sinon doublon avec la liste A-Z). */}
      {sorted.length > 0 && !deferredSearch && showTopSection ? (
        <section className="mx-auto mt-2 max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="mb-4 inline-flex items-center gap-2 font-semibold text-text text-xl">
            <Trophy size={20} strokeWidth={2} className="text-accent-to" aria-hidden="true" />
            Les plus prolifiques
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
            {topStudios.map((studio) => (
              <StudiosIndexTopCard key={studio.id} studio={studio} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Listing A-Z complet — sections sticky, scannable, SEO-friendly. */}
      {sorted.length > 0 ? (
        <section className="mx-auto mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
          {!deferredSearch ? (
            <h2 className="mb-2 font-semibold text-text text-xl">Tous les studios</h2>
          ) : null}
          {deferredSearch && matchCount === 0 ? (
            <EmptyState
              icon={SearchX}
              title="Aucun studio trouvé"
              description={`Pas de match pour «${searchInput}». Essaie un autre nom ou pays.`}
            />
          ) : (
            grouped.map((group) => (
              <StudiosIndexLetterSection
                key={group.letter}
                letter={group.letter}
                studios={group.studios}
                matchesSearch={matchesSearch}
                hasSearch={Boolean(deferredSearch)}
              />
            ))
          )}
        </section>
      ) : null}
    </div>
  );
}
