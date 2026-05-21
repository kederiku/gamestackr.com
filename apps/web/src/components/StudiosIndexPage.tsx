import type { components } from "@gamestackr/api-types";
import { Building2, PackageX, SearchX, Trophy } from "lucide-react";
import { useMemo } from "react";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StructuredData } from "@/components/StructuredData";
import { StudiosIndexLetterSection } from "@/components/studio/StudiosIndexLetterSection";
import { StudiosIndexTopCard } from "@/components/studio/StudiosIndexTopCard";
import { TaxonomyLetterNav } from "@/components/TaxonomyLetterNav";
import { TaxonomySearchField } from "@/components/TaxonomySearchField";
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

  // Lettres présentes dans la liste (Set pour O(1) lookup côté
  // TaxonomyLetterNav). Recalculé seulement quand `grouped` change.
  // En présence d'une recherche, on filtre les groupes pour ne garder
  // que ceux avec au moins un match — sinon la nav "promet" des lettres
  // dont la section est complètement cachée. IMPORTANT : ce hook doit
  // rester avant les early returns (isLoading/isError) pour respecter
  // les règles des hooks (count constant entre renders).
  const availableLetters = useMemo(() => {
    if (deferredSearch) {
      return new Set(
        grouped
          .filter((g) => g.studios.some(matchesSearch))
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

  // Stats hero : nombre de studios + total de jeux (somme games_count) +
  // nombre de pays uniques. Affichage gracieux (skip si stat = 0).
  const totalGames = sorted.reduce((a, s) => a + (s.games_count ?? 0), 0);
  const uniqueCountries = new Set(
    sorted.map((s) => s.country?.slug).filter((slug): slug is string => Boolean(slug)),
  ).size;

  return (
    <div className="pb-16">
      <StructuredData data={collectionSchema} />
      <StructuredData data={breadcrumbSchema} />
      <Breadcrumbs items={breadcrumbs} />

      {/* Hero éditorial — refonte design : eyebrow "Création" + titre
       *  display géant + sous-titre + stats row (studios / jeux / pays). */}
      <header className="mx-auto max-w-[1680px] px-4 pt-10 pb-8 sm:px-6 lg:px-8 lg:pt-14">
        <span className="mb-3 inline-block font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
          Création
        </span>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
          <div className="max-w-[680px]">
            <h1 className="h-display-xl text-text">
              Studios &amp; éditeurs
            </h1>
            <p className="mt-4 text-[15px] text-text-muted leading-relaxed sm:text-base">
              {DESCRIPTION}
            </p>
          </div>

          {/* Stats row à droite (desktop) — gradient sur le 1er chiffre
           *  (les studios = star de la page, signal visuel "fort"). */}
          {sorted.length > 0 ? (
            <dl className="grid shrink-0 grid-cols-3 gap-x-6 gap-y-1 sm:gap-x-8">
              <HeroStat value={sorted.length} label="Studios" />
              {totalGames > 0 ? (
                <HeroStat value={totalGames} label="Jeux référencés" />
              ) : null}
              {uniqueCountries > 0 ? (
                <HeroStat value={uniqueCountries} label="Pays" />
              ) : null}
            </dl>
          ) : null}
        </div>

      </header>

      {/* Sticky bar : search + nav alphabétique. Se cale `top-16` sous le
       *  Header global (z-50, h-16) avec un z-30 → reste sous le Header
       *  mais au-dessus des letter rows et des cards. backdrop-blur +
       *  border-b reprennent le pattern Header pour une continuité
       *  visuelle. Affichée seulement si on a au moins quelque chose à
       *  lister — sur écran vide, pas d'intérêt. */}
      {sorted.length > 0 ? (
        <div className="sticky top-16 z-30 border-bg-divider/40 border-b bg-bg-glass backdrop-blur-xl backdrop-saturate-[1.8]">
          <div className="mx-auto max-w-[1680px] px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-6">
              <TaxonomySearchField
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Rechercher un studio, un pays…"
                ariaLabel="Rechercher un studio"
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
        <section className="mx-auto mt-6 max-w-[1680px] px-4 sm:px-6 lg:px-8">
          {/* Wrapper "panel premium" : border subtle + bg légèrement
           *  élevé + halo accent en haut → isole visuellement la section
           *  "shelf" curated du reste de la liste exhaustive. */}
          <div className="relative overflow-hidden rounded-card border border-white/[0.05] bg-white/[0.015] p-5 sm:p-7">
            {/* Halo accent top — signature "shelf featured" subtle. */}
            <span
              aria-hidden="true"
              className="-translate-x-1/2 pointer-events-none absolute top-0 left-1/2 h-[2px] w-[60%] bg-gradient-to-r from-transparent via-accent-to/40 to-transparent"
            />

            <header className="mb-5 flex items-end justify-between gap-4">
              <div>
                <span className="mb-1.5 inline-flex items-center gap-1.5 font-medium font-mono text-[11px] text-accent-to uppercase tracking-[0.14em]">
                  <Trophy size={12} strokeWidth={2.25} aria-hidden="true" />
                  Top studios
                </span>
                <h2 className="font-display font-semibold text-text text-[22px] -tracking-[0.02em] sm:text-[26px]">
                  Les plus prolifiques
                </h2>
                <p className="mt-1 font-mono text-[12px] text-text-dim tracking-[0.02em]">
                  Top {topStudios.length} par jeux référencés
                </p>
              </div>
            </header>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
              {topStudios.map((studio) => (
                <StudiosIndexTopCard key={studio.id} studio={studio} />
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

interface HeroStatProps {
  value: number;
  label: string;
}

/** Mini stat du hero index — chiffre `font-display` big au-dessus d'un
 *  label mono uppercase dim. Pattern cohérent avec StudioStatBanner mais
 *  sans wrapper card (les stats du hero vivent dans l'air, alignées
 *  à droite). Pas de gradient ici — la signature gradient est réservée
 *  aux lettres A-Z (séparateurs de la liste). Garder un seul endroit où
 *  le gradient apparaît rend la signature plus forte. */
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
