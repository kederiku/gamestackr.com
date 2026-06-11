import type { components } from "@gamestackr/api-types";
import { Building2, PackageX, SearchX } from "lucide-react";
import { useMemo } from "react";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StudiosIndexListCard } from "@/components/studio/StudiosIndexListCard";
import { StudiosIndexTopCard } from "@/components/studio/StudiosIndexTopCard";
import { HeroStat } from "@/components/taxonomy/HeroStat";
import { IndexLetterSection } from "@/components/taxonomy/IndexLetterSection";
import { IndexStickyBar } from "@/components/taxonomy/IndexStickyBar";
import { IndexTopPanel } from "@/components/taxonomy/IndexTopPanel";
import { useTaxonomyIndexFilter } from "@/lib/useTaxonomyIndexFilter";

type Company = components["schemas"]["Company"];

interface StudiosIndexPageProps {
  items: Company[] | undefined;
  isLoading: boolean;
  isError: boolean;
}

const TOP_COUNT = 12;
const DESCRIPTION =
  "Tous les studios et éditeurs ayant au moins un jeu sur Gamestackr. " +
  "Triés par défaut alphabétiquement, avec en tête les plus prolifiques.";

/** Matcher studios : recherche dans le nom ET le nom du pays ("japon" →
 *  studios JP). Défini au niveau module (fonction pure, sans closure) pour
 *  garder une référence stable — sinon `useTaxonomyIndexFilter` ré-invaliderait
 *  son memo `matchCount` à chaque render (filter O(N) sur 200+ items). */
const matchStudio = (s: Company & { slug: string }, q: string): boolean =>
  s.name.toLowerCase().includes(q) || (s.country?.name?.toLowerCase().includes(q) ?? false);

/**
 * Page d'index des studios — vue éditoriale riche (vs taxonomies génériques).
 *
 * WHY : remplace le rendu pills de `TaxonomyIndexPage` (utilisé par genres/
 *   franchises/tags) par une vue plus riche, car les studios méritent leur
 *   identité visuelle (logos, pays, années). Filtrage SEO-friendly : les
 *   cards non-matchées sont `hidden` (display:none) mais restent dans le
 *   DOM — Google les voit toujours pour le maillage interne.
 *   Orchestrateur léger — la logique métier vit dans `useTaxonomyIndexFilter`
 *   (lib/, partagé avec /franchises), les pièces de layout partagées dans
 *   `taxonomy/` et les leaves spécifiques dans `studio/` :
 *   `StudiosIndexTopCard`, `StudiosIndexListCard`.
 * STRUCTURE :
 *   - Head SEO (CollectionPage + ItemList JSON-LD) émis côté serveur via le
 *     `meta` export de la route `/studios` (cf. `taxonomyIndexMeta`)
 *   - Hero : h1 + intro + compteur + recherche client-side (deferred)
 *   - Section "Top studios" (top 12 par games_count) — masquée si recherche
 *     active ou trop peu de studios pour différencier
 *   - Section "Liste A-Z" : groupes lettrés (header sticky) + cards
 *     horizontales fines (logo 40×40 + nom + meta pays/année/jeux)
 *   - Empty state si zéro match du filtre search
 * DEPS :
 *   - Props : `items` (Company[]), `isLoading`, `isError` (depuis route)
 *   - `useTaxonomyIndexFilter` (lib/) : toute la logique sort + group + match
 *   - Partagés : `HeroStat`, `IndexStickyBar`, `IndexTopPanel`,
 *     `IndexLetterSection` (taxonomy/)
 *   - Leaves : `StudiosIndexTopCard`, `StudiosIndexListCard`
 */
export function StudiosIndexPage({ items, isLoading, isError }: StudiosIndexPageProps) {
  const breadcrumbs: BreadcrumbItem[] = [{ name: "Accueil", path: "/" }, { name: "Studios" }];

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
  } = useTaxonomyIndexFilter<Company>(items, TOP_COUNT, matchStudio);

  // Lettres présentes dans la liste (Set pour O(1) lookup côté
  // TaxonomyLetterNav). Recalculé seulement quand `grouped` change.
  // En présence d'une recherche, on filtre les groupes pour ne garder
  // que ceux avec au moins un match — sinon la nav "promet" des lettres
  // dont la section est complètement cachée. IMPORTANT : ce hook doit
  // rester avant les early returns (isLoading/isError) pour respecter
  // les règles des hooks (count constant entre renders).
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
        description="Impossible de charger la liste des studios."
        fullHeight
      />
    );
  }

  // Stats hero : nombre de studios + total de jeux (somme games_count) +
  // nombre de pays uniques. Affichage gracieux (skip si stat = 0).
  const totalGames = sorted.reduce((a, s) => a + (s.games_count ?? 0), 0);
  const uniqueCountries = new Set(
    sorted.map((s) => s.country?.slug).filter((slug): slug is string => Boolean(slug)),
  ).size;

  return (
    <div className="pb-16">
      <Breadcrumbs items={breadcrumbs} />

      {/* Hero éditorial — refonte design : eyebrow "Création" + titre
       *  display géant + sous-titre + stats row (studios / jeux / pays). */}
      <header className="mx-auto max-w-[1680px] px-4 pt-10 pb-8 sm:px-6 lg:px-8 lg:pt-14">
        <span className="mb-3 inline-block font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
          Création
        </span>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
          <div className="max-w-[680px]">
            <h1 className="h-display-xl text-text">Studios &amp; éditeurs</h1>
            <p className="mt-4 text-[15px] text-text-muted leading-relaxed sm:text-base">
              {DESCRIPTION}
            </p>
          </div>

          {/* Stats row à droite (desktop) — gradient sur le 1er chiffre
           *  (les studios = star de la page, signal visuel "fort"). */}
          {sorted.length > 0 ? (
            <dl className="grid shrink-0 grid-cols-3 gap-x-6 gap-y-1 sm:gap-x-8">
              <HeroStat value={sorted.length} label="Studios" />
              {totalGames > 0 ? <HeroStat value={totalGames} label="Jeux référencés" /> : null}
              {uniqueCountries > 0 ? <HeroStat value={uniqueCountries} label="Pays" /> : null}
            </dl>
          ) : null}
        </div>
      </header>

      {/* Sticky bar : search + nav alphabétique. Affichée seulement si on a
       *  au moins quelque chose à lister — sur écran vide, pas d'intérêt. */}
      {sorted.length > 0 ? (
        <IndexStickyBar
          searchInput={searchInput}
          onSearchChange={setSearchInput}
          placeholder="Rechercher un studio, un pays…"
          ariaLabel="Rechercher un studio"
          availableLetters={availableLetters}
          deferredSearch={deferredSearch}
          matchCount={matchCount}
        />
      ) : null}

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
        <IndexTopPanel eyebrow="Top studios" topCount={top.length}>
          {top.map((studio) => (
            <StudiosIndexTopCard key={studio.id} studio={studio} />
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
                Tous les studios
                <span className="ml-1.5 font-mono font-normal text-[13px] text-text-dim tabular-nums tracking-normal">
                  ({sorted.length})
                </span>
              </h2>
              <p className="mt-1 font-mono text-[12px] text-text-dim tracking-[0.02em]">
                Triés alphabétiquement
              </p>
            </header>
          ) : null}
          {deferredSearch && matchCount === 0 ? (
            <EmptyState
              icon={SearchX}
              title="Aucun studio trouvé"
              description={`Pas de match pour «${searchInput}». Essaie un autre nom ou pays.`}
            />
          ) : (
            grouped.map((group) => (
              <IndexLetterSection
                key={group.letter}
                letter={group.letter}
                items={group.items}
                matchesSearch={matchesSearch}
                hasSearch={Boolean(deferredSearch)}
                countLabel="studio"
                renderCard={(studio) => <StudiosIndexListCard studio={studio} />}
              />
            ))
          )}
        </section>
      ) : null}
    </div>
  );
}
