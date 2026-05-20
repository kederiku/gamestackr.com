import type { components } from "@gamestackr/api-types";
import { Layers, PackageX, Search, SearchX, Trophy } from "lucide-react";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { FranchisesIndexLetterSection } from "@/components/franchise/FranchisesIndexLetterSection";
import { FranchisesIndexTopCard } from "@/components/franchise/FranchisesIndexTopCard";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StructuredData } from "@/components/StructuredData";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { useFranchisesFilter } from "@/lib/useFranchisesFilter";

type Franchise = components["schemas"]["Franchise"];

interface FranchisesIndexPageProps {
  items: Franchise[] | undefined;
  isLoading: boolean;
  isError: boolean;
}

const SITE_URL = "https://gamestackr.com";
const TOP_COUNT = 12;
const DESCRIPTION =
  "Toutes les franchises de jeux référencées sur Gamestackr. " +
  "De Final Fantasy à The Witcher, explore les sagas qui ont marqué le médium.";

/**
 * Page d'index des franchises — vue éditoriale riche (jumelle de /studios).
 *
 * WHY : remplace le rendu pills de `TaxonomyIndexPage` par une page dédiée
 *   exposant la portée temporelle et le nombre de jeux de chaque franchise.
 *   Pattern identique à `StudiosIndexPage` (hero + top + A-Z) — duplication
 *   acceptée pour éviter une abstraction prématurée : les leaves diffèrent
 *   (pas de logo/country pour les franchises, mais year range + initiale
 *   gradient), et la généricisation côté types serait coûteuse pour un gain
 *   limité (2 callers).
 * STRUCTURE :
 *   - StructuredData : CollectionPage + ItemList JSON-LD
 *   - Hero : h1 + intro + compteur + recherche client-side (deferred)
 *   - Section "Plus prolifiques" (top 12 par games_count) — masquée si
 *     recherche active ou trop peu de franchises pour différencier
 *   - Section "Liste A-Z" : groupes lettrés (header sticky) + cards
 *     horizontales (badge initiale + nom + year range + nb jeux)
 *   - Empty state si zéro match du filtre search
 * DEPS :
 *   - Props : `items` (Franchise[]), `isLoading`, `isError` (depuis route)
 *   - `useFranchisesFilter` (lib/) : toute la logique sort + group + match
 *   - Sous-composants : `FranchisesIndexTopCard`, `FranchisesIndexLetterSection`
 */
export function FranchisesIndexPage({ items, isLoading, isError }: FranchisesIndexPageProps) {
  const canonicalUrl = `${SITE_URL}/franchises`;

  useDocumentMeta({
    title: "Franchises",
    description: DESCRIPTION,
    canonicalUrl,
  });

  const breadcrumbs: BreadcrumbItem[] = [
    { name: "Accueil", path: "/" },
    { name: "Franchises" },
  ];

  const {
    sorted,
    topFranchises,
    grouped,
    matchesSearch,
    matchCount,
    showTopSection,
    searchInput,
    setSearchInput,
    deferredSearch,
  } = useFranchisesFilter(items, TOP_COUNT);

  if (isLoading) {
    return <LoadingSpinner size="lg" fullHeight />;
  }

  if (isError) {
    return (
      <EmptyState
        icon={PackageX}
        title="Erreur de chargement"
        description="Impossible de charger la liste des franchises."
        fullHeight
      />
    );
  }

  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Franchises",
    description: DESCRIPTION,
    url: canonicalUrl,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: sorted.length,
      itemListElement: sorted.slice(0, 100).map((it, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE_URL}/franchises/${it.slug}`,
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
        <h1 className="font-bold text-3xl text-text sm:text-4xl">Franchises</h1>
        <p className="mt-3 max-w-2xl text-text-muted">{DESCRIPTION}</p>
        <p className="mt-1.5 text-text-dim text-xs tabular-nums">
          {sorted.length} franchise{sorted.length > 1 ? "s" : ""} référencée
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
            placeholder="Rechercher une franchise…"
            aria-label="Rechercher une franchise"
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
          icon={Layers}
          title="Aucune franchise"
          description="Pas encore de franchise référencée sur Gamestackr."
        />
      ) : null}

      {/* Top franchises — masqué si recherche active ou catalogue trop petit. */}
      {sorted.length > 0 && !deferredSearch && showTopSection ? (
        <section className="mx-auto mt-2 max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="mb-4 inline-flex items-center gap-2 font-semibold text-text text-xl">
            <Trophy size={20} strokeWidth={2} className="text-accent-to" aria-hidden="true" />
            Les plus prolifiques
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
            {topFranchises.map((franchise) => (
              <FranchisesIndexTopCard key={franchise.id} franchise={franchise} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Listing A-Z complet — sections sticky, scannable, SEO-friendly. */}
      {sorted.length > 0 ? (
        <section className="mx-auto mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
          {!deferredSearch ? (
            <h2 className="mb-2 font-semibold text-text text-xl">Toutes les franchises</h2>
          ) : null}
          {deferredSearch && matchCount === 0 ? (
            <EmptyState
              icon={SearchX}
              title="Aucune franchise trouvée"
              description={`Pas de match pour «${searchInput}». Essaie un autre nom.`}
            />
          ) : (
            grouped.map((group) => (
              <FranchisesIndexLetterSection
                key={group.letter}
                letter={group.letter}
                franchises={group.franchises}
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
