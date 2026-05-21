import type { components } from "@gamestackr/api-types";
import { Layers, PackageX, SearchX, Trophy } from "lucide-react";
import { useMemo } from "react";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { FranchisesIndexLetterSection } from "@/components/franchise/FranchisesIndexLetterSection";
import { FranchisesIndexTopCard } from "@/components/franchise/FranchisesIndexTopCard";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StructuredData } from "@/components/StructuredData";
import { TaxonomyLetterNav } from "@/components/TaxonomyLetterNav";
import { TaxonomySearchField } from "@/components/TaxonomySearchField";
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
  "Toutes les franchises de jeux référencées sur GameStackr. " +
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
 *   - Hero : eyebrow "Univers" + titre display + sous-titre + stats row
 *     (franchises / jeux / années couvertes)
 *   - Search refondue (border subtle + bg-card)
 *   - Section "Plus prolifiques" — wrapper panel premium + halo accent +
 *     eyebrow Trophy + sous-titre + grille top cards
 *   - Section "Tous les franchises" — eyebrow "Référentiel" + groupes A-Z
 *     sticky avec lettre gradient brand + dot accent + ligne subtle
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

  // Lettres présentes dans la liste (Set pour O(1) lookup). En recherche
  // active, on filtre pour ne garder que les groupes avec au moins un
  // match — sinon la TaxonomyLetterNav promet des sections cachées.
  // IMPORTANT : ce hook doit rester avant les early returns
  // (isLoading/isError) pour respecter les règles des hooks.
  const availableLetters = useMemo(() => {
    if (deferredSearch) {
      return new Set(
        grouped
          .filter((g) => g.franchises.some(matchesSearch))
          .map((g) => g.letter),
      );
    }
    return new Set(grouped.map((g) => g.letter));
    // biome-ignore lint/correctness/useExhaustiveDependencies: matchesSearch closes over deferredSearch
  }, [grouped, deferredSearch]);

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

  // Stats hero : nb de franchises + total de jeux + amplitude années couvertes
  // (max(last_release_year) - min(first_release_year), affichage gracieux).
  const totalGames = sorted.reduce((a, f) => a + (f.games_count ?? 0), 0);
  const yearsValid = sorted.flatMap((f) => [
    f.first_release_year,
    f.last_release_year,
  ]).filter((y): y is number => y != null && y > 0);
  const yearsCovered =
    yearsValid.length > 0 ? Math.max(...yearsValid) - Math.min(...yearsValid) : 0;

  return (
    <div className="pb-16">
      <StructuredData data={collectionSchema} />
      <StructuredData data={breadcrumbSchema} />
      <Breadcrumbs items={breadcrumbs} />

      {/* Hero éditorial — refonte design : eyebrow "Univers" + titre
       *  display géant + sous-titre + stats row à droite. */}
      <header className="mx-auto max-w-[1680px] px-4 pt-10 pb-8 sm:px-6 lg:px-8 lg:pt-14">
        <span className="mb-3 inline-block font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
          Univers
        </span>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
          <div className="max-w-[680px]">
            <h1 className="h-display-xl text-text">
              Franchises
            </h1>
            <p className="mt-4 text-[15px] text-text-muted leading-relaxed sm:text-base">
              {DESCRIPTION}
            </p>
          </div>

          {/* Stats row à droite (desktop) — chiffres en font-display, sobres
           *  sans gradient (le gradient reste réservé aux lettres A-Z). */}
          {sorted.length > 0 ? (
            <dl className="grid shrink-0 grid-cols-3 gap-x-6 gap-y-1 sm:gap-x-8">
              <HeroStat value={sorted.length} label="Franchises" />
              {totalGames > 0 ? (
                <HeroStat value={totalGames} label="Jeux liés" />
              ) : null}
              {yearsCovered > 0 ? (
                <HeroStat value={yearsCovered} label="Années" />
              ) : null}
            </dl>
          ) : null}
        </div>

      </header>

      {/* Sticky bar : search + nav alphabétique. `top-16` sous le Header
       *  global, z-30 (sous le Header z-50, au-dessus des letter rows).
       *  backdrop-blur + border-b reprennent le pattern Header pour une
       *  continuité visuelle. Affichée seulement si on a quelque chose à
       *  lister. */}
      {sorted.length > 0 ? (
        <div className="sticky top-16 z-30 border-bg-divider/40 border-b bg-bg-glass backdrop-blur-xl backdrop-saturate-[1.8]">
          <div className="mx-auto max-w-[1680px] px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-6">
              <TaxonomySearchField
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Rechercher une franchise…"
                ariaLabel="Rechercher une franchise"
                className="md:max-w-sm"
              />
              <TaxonomyLetterNav availableLetters={availableLetters} />
            </div>
            {deferredSearch ? (
              <p className="mt-2 font-mono text-[12px] text-text-muted tabular-nums">
                {matchCount} résultat{matchCount > 1 ? "s" : ""} pour «&nbsp;{searchInput}&nbsp;»
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {sorted.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="Aucune franchise"
          description="Pas encore de franchise référencée sur GameStackr."
        />
      ) : null}

      {/* Top franchises — wrapper panel premium avec halo accent top, eyebrow
       *  Trophy + sous-titre. Masqué si recherche ou trop peu pour différencier. */}
      {sorted.length > 0 && !deferredSearch && showTopSection ? (
        <section className="mx-auto mt-6 max-w-[1680px] px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-card border border-white/[0.05] bg-white/[0.015] p-5 sm:p-7">
            <span
              aria-hidden="true"
              className="-translate-x-1/2 pointer-events-none absolute top-0 left-1/2 h-[2px] w-[60%] bg-gradient-to-r from-transparent via-accent-to/40 to-transparent"
            />

            <header className="mb-5 flex items-end justify-between gap-4">
              <div>
                <span className="mb-1.5 inline-flex items-center gap-1.5 font-medium font-mono text-[11px] text-accent-to uppercase tracking-[0.14em]">
                  <Trophy size={12} strokeWidth={2.25} aria-hidden="true" />
                  Top franchises
                </span>
                <h2 className="font-display font-semibold text-text text-[22px] -tracking-[0.02em] sm:text-[26px]">
                  Les plus prolifiques
                </h2>
                <p className="mt-1 font-mono text-[12px] text-text-dim tracking-[0.02em]">
                  Top {topFranchises.length} par jeux référencés
                </p>
              </div>
            </header>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
              {topFranchises.map((franchise) => (
                <FranchisesIndexTopCard key={franchise.id} franchise={franchise} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Listing A-Z complet — sections sticky, scannable, SEO-friendly. */}
      {sorted.length > 0 ? (
        <section className="mx-auto mt-14 max-w-[1680px] px-4 sm:px-6 lg:px-8">
          {!deferredSearch ? (
            <header className="mb-6">
              <span className="mb-1.5 inline-block font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.14em]">
                Référentiel
              </span>
              <h2 className="font-display font-semibold text-text text-[22px] -tracking-[0.02em] sm:text-[26px]">
                Toutes les franchises
                <span className="ml-1.5 font-mono font-normal text-[13px] text-text-dim tabular-nums tracking-normal">
                  ({sorted.length})
                </span>
              </h2>
              <p className="mt-1 font-mono text-[12px] text-text-dim tracking-[0.02em]">
                Triées alphabétiquement
              </p>
            </header>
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

interface HeroStatProps {
  value: number;
  label: string;
}

/** Mini stat du hero index — chiffre `font-display` big au-dessus d'un
 *  label mono uppercase dim. Pas de gradient (réservé aux lettres A-Z
 *  des séparateurs de section). */
function HeroStat({ value, label }: HeroStatProps) {
  return (
    <div className="flex flex-col gap-1">
      <dd className="h-display-lg text-text tabular-nums">
        {value}
      </dd>
      <dt className="font-medium font-mono text-[10px] text-text-dim uppercase tracking-[0.1em]">
        {label}
      </dt>
    </div>
  );
}
