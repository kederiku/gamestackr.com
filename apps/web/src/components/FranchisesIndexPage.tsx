import type { components } from "@gamestackr/api-types";
import { Layers, PackageX, SearchX } from "lucide-react";
import { useMemo } from "react";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { FranchisesIndexListCard } from "@/components/franchise/FranchisesIndexListCard";
import { FranchisesIndexTopCard } from "@/components/franchise/FranchisesIndexTopCard";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { HeroStat } from "@/components/taxonomy/HeroStat";
import { IndexLetterSection } from "@/components/taxonomy/IndexLetterSection";
import { IndexStickyBar } from "@/components/taxonomy/IndexStickyBar";
import { IndexTopPanel } from "@/components/taxonomy/IndexTopPanel";
import { useTaxonomyIndexFilter } from "@/lib/useTaxonomyIndexFilter";

type Franchise = components["schemas"]["Franchise"];

interface FranchisesIndexPageProps {
  items: Franchise[] | undefined;
  isLoading: boolean;
  isError: boolean;
}

const TOP_COUNT = 12;
const DESCRIPTION =
  "Toutes les franchises de jeux référencées sur GameStackr. " +
  "De Final Fantasy à The Witcher, explore les sagas qui ont marqué le médium.";

/** Matcher franchises : recherche dans le nom uniquement (pas de country/year —
 *  un icontains d'année serait trompeur). Défini au niveau module (fonction
 *  pure) pour garder une référence stable et éviter de ré-invalider le memo
 *  `matchCount` de `useTaxonomyIndexFilter` à chaque render. */
const matchFranchise = (f: Franchise & { slug: string }, q: string): boolean =>
  f.name.toLowerCase().includes(q);

/**
 * Page d'index des franchises — vue éditoriale riche (jumelle de /studios).
 *
 * WHY : remplace le rendu pills de `TaxonomyIndexPage` par une page dédiée
 *   exposant la portée temporelle et le nombre de jeux de chaque franchise.
 *   Pattern identique à `StudiosIndexPage` (hero + top + A-Z) — le layout
 *   commun est mutualisé dans `taxonomy/` (HeroStat, IndexStickyBar,
 *   IndexTopPanel, IndexLetterSection) et la logique dans
 *   `useTaxonomyIndexFilter` ; seules les leaves restent spécifiques (pas de
 *   logo/country pour les franchises, mais year range + initiale gradient).
 * STRUCTURE :
 *   - Head SEO (CollectionPage + ItemList JSON-LD) émis côté serveur via le
 *     `meta` export de la route `/franchises` (cf. `taxonomyIndexMeta`)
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
 *   - `useTaxonomyIndexFilter` (lib/) : toute la logique sort + group + match
 *   - Partagés : `HeroStat`, `IndexStickyBar`, `IndexTopPanel`,
 *     `IndexLetterSection` (taxonomy/)
 *   - Leaves : `FranchisesIndexTopCard`, `FranchisesIndexListCard`
 */
export function FranchisesIndexPage({ items, isLoading, isError }: FranchisesIndexPageProps) {
  const breadcrumbs: BreadcrumbItem[] = [{ name: "Accueil", path: "/" }, { name: "Franchises" }];

  const {
    sorted,
    top,
    grouped,
    matchesSearch,
    matchCount,
    showTopSection,
    searchInput,
    setSearchInput,
    deferredSearch,
  } = useTaxonomyIndexFilter<Franchise>(items, TOP_COUNT, matchFranchise);

  // Lettres présentes dans la liste (Set pour O(1) lookup). En recherche
  // active, on filtre pour ne garder que les groupes avec au moins un
  // match — sinon la TaxonomyLetterNav promet des sections cachées.
  // IMPORTANT : ce hook doit rester avant les early returns
  // (isLoading/isError) pour respecter les règles des hooks.
  const availableLetters = useMemo(() => {
    if (deferredSearch) {
      return new Set(grouped.filter((g) => g.items.some(matchesSearch)).map((g) => g.letter));
    }
    return new Set(grouped.map((g) => g.letter));
  }, [grouped, deferredSearch, matchesSearch]);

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

  // Stats hero : nb de franchises + total de jeux + amplitude années couvertes
  // (max(last_release_year) - min(first_release_year), affichage gracieux).
  const totalGames = sorted.reduce((a, f) => a + (f.games_count ?? 0), 0);
  const yearsValid = sorted
    .flatMap((f) => [f.first_release_year, f.last_release_year])
    .filter((y): y is number => y != null && y > 0);
  const yearsCovered =
    yearsValid.length > 0 ? Math.max(...yearsValid) - Math.min(...yearsValid) : 0;

  return (
    <div className="pb-16">
      <Breadcrumbs items={breadcrumbs} />

      {/* Hero éditorial — refonte design : eyebrow "Univers" + titre
       *  display géant + sous-titre + stats row à droite. */}
      <header className="mx-auto max-w-[1680px] px-4 pt-10 pb-8 sm:px-6 lg:px-8 lg:pt-14">
        <span className="mb-3 inline-block font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
          Univers
        </span>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
          <div className="max-w-[680px]">
            <h1 className="h-display-xl text-text">Franchises</h1>
            <p className="mt-4 text-[15px] text-text-muted leading-relaxed sm:text-base">
              {DESCRIPTION}
            </p>
          </div>

          {/* Stats row à droite (desktop) — chiffres en font-display, sobres
           *  sans gradient (le gradient reste réservé aux lettres A-Z). */}
          {sorted.length > 0 ? (
            <dl className="grid shrink-0 grid-cols-3 gap-x-6 gap-y-1 sm:gap-x-8">
              <HeroStat value={sorted.length} label="Franchises" />
              {totalGames > 0 ? <HeroStat value={totalGames} label="Jeux liés" /> : null}
              {yearsCovered > 0 ? <HeroStat value={yearsCovered} label="Années" /> : null}
            </dl>
          ) : null}
        </div>
      </header>

      {/* Sticky bar : search + nav alphabétique. Affichée seulement si on a
       *  quelque chose à lister. */}
      {sorted.length > 0 ? (
        <IndexStickyBar
          searchInput={searchInput}
          onSearchChange={setSearchInput}
          placeholder="Rechercher une franchise…"
          ariaLabel="Rechercher une franchise"
          availableLetters={availableLetters}
          deferredSearch={deferredSearch}
          matchCount={matchCount}
        />
      ) : null}

      {sorted.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="Aucune franchise"
          description="Pas encore de franchise référencée sur GameStackr."
        />
      ) : null}

      {/* Top franchises — panel premium avec halo accent top, eyebrow Trophy
       *  + sous-titre. Masqué si recherche ou trop peu pour différencier. */}
      {sorted.length > 0 && !deferredSearch && showTopSection ? (
        <IndexTopPanel eyebrow="Top franchises" topCount={top.length}>
          {top.map((franchise) => (
            <FranchisesIndexTopCard key={franchise.id} franchise={franchise} />
          ))}
        </IndexTopPanel>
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
              <IndexLetterSection
                key={group.letter}
                letter={group.letter}
                items={group.items}
                matchesSearch={matchesSearch}
                hasSearch={Boolean(deferredSearch)}
                countLabel="franchise"
                renderCard={(franchise) => <FranchisesIndexListCard franchise={franchise} />}
              />
            ))
          )}
        </section>
      ) : null}
    </div>
  );
}
