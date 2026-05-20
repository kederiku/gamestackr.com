import type { components } from "@gamestackr/api-types";
import { Building2, PackageX, Search, SearchX, Trophy } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { Link } from "react-router";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StructuredData } from "@/components/StructuredData";
import { StudioStatusBadge } from "@/components/studio/StudioStatusBadge";
import { cn } from "@/lib/cn";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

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
 * STRUCTURE :
 *   - StructuredData : CollectionPage + ItemList JSON-LD
 *   - Hero : h1 + intro + compteur + recherche client-side (deferred)
 *   - Section "Top studios" (top 12 par games_count, cards visuelles)
 *   - Section "Liste A-Z" : groupes lettrés (header sticky) + cards
 *     horizontales fines (logo 40×40 + nom + meta pays/année/jeux)
 *   - Empty state si zéro match du filtre search
 * DEPS :
 *   - Props : `items` (Company[]), `isLoading`, `isError` (depuis route)
 *   - `useDeferredValue` (filter non-bloquant si liste >200 entries)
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

  const [searchInput, setSearchInput] = useState("");
  // useDeferredValue : si la liste est très grande (200+), le filter
  // n'est pas bloquant. La frappe reste fluide, le filter rattrape.
  const deferredSearch = useDeferredValue(searchInput.trim().toLowerCase());

  // Studios triés alphabétiquement avec slug valide. Calculé une seule
  // fois (mémoïsé par `items`) — sert de source pour top + groupes A-Z.
  const sorted = useMemo<Array<Company & { slug: string }>>(
    () =>
      (items ?? [])
        .filter((it): it is Company & { slug: string } => Boolean(it.slug))
        .sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [items],
  );

  // Top 12 par games_count — décroissant. Stable secondaire sur le nom
  // pour ne pas dépendre de l'ordre d'arrivée des ties (ex: 2 studios à
  // 5 jeux → alphabétique pour la lecture déterministe). `?? 0` pour les
  // tests / vieilles versions sans annotation. Si on n'a pas significa-
  // tivement plus de studios que TOP_COUNT, le top serait redondant avec
  // la liste A-Z → on le masque (cf. `showTopSection` plus bas).
  const topStudios = useMemo(
    () =>
      [...sorted]
        .sort((a, b) => {
          const diff = (b.games_count ?? 0) - (a.games_count ?? 0);
          if (diff !== 0) return diff;
          return a.name.localeCompare(b.name, "fr");
        })
        .slice(0, TOP_COUNT),
    [sorted],
  );

  // Le "Top studios" n'apporte rien si on a déjà tout dans la liste A-Z
  // sans avoir besoin de scroller. Seuil = TOP_COUNT × 1.5 → si on a
  // 12-18 studios, on saute le top. Au-delà, on l'affiche.
  const showTopSection = sorted.length > TOP_COUNT * 1.5;

  // Groupes A-Z. Studios commençant par un chiffre ou caractère spécial
  // → groupe "#". Tri stable (sorted est déjà alphabétique).
  const grouped = useMemo(() => {
    const map = new Map<string, typeof sorted>();
    for (const studio of sorted) {
      const firstChar = studio.name[0]?.toUpperCase() ?? "#";
      const letter = /^[A-Z]$/.test(firstChar) ? firstChar : "#";
      const arr = map.get(letter) ?? [];
      arr.push(studio);
      map.set(letter, arr);
    }
    // Tri des groupes : # en premier (si présent), puis A-Z.
    const letters = Array.from(map.keys()).sort((a, b) => {
      if (a === "#") return -1;
      if (b === "#") return 1;
      return a.localeCompare(b);
    });
    return letters.map((letter) => ({ letter, studios: map.get(letter) ?? [] }));
  }, [sorted]);

  // Helper : un studio matche-t-il la recherche ? Recherche dans le nom
  // ET dans le nom du pays (pratique : "japon" → tous les studios JP).
  const matchesSearch = (s: Company & { slug: string }): boolean => {
    if (!deferredSearch) return true;
    if (s.name.toLowerCase().includes(deferredSearch)) return true;
    if (s.country?.name?.toLowerCase().includes(deferredSearch)) return true;
    return false;
  };

  const matchCount = useMemo(
    () => (deferredSearch ? sorted.filter(matchesSearch).length : sorted.length),
    // biome-ignore lint/correctness/useExhaustiveDependencies: matchesSearch closes over deferredSearch
    [sorted, deferredSearch],
  );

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
              <TopStudioCard key={studio.id} studio={studio} />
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
              <LetterSection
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

interface TopStudioCardProps {
  studio: Company & { slug: string };
}

function TopStudioCard({ studio }: TopStudioCardProps) {
  return (
    <Link
      to={`/studios/${studio.slug}`}
      className="group/card flex flex-col items-center gap-3 rounded-xl border border-bg-divider/30 bg-bg-elevated/60 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-bg-divider/60 hover:bg-bg-elevated hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/60"
    >
      <div className="flex size-16 items-center justify-center overflow-hidden rounded-lg bg-bg-elevated ring-1 ring-bg-divider/40">
        {studio.logo_url ? (
          <img
            src={studio.logo_url}
            alt=""
            className="size-full object-contain"
            loading="lazy"
          />
        ) : (
          <span className="font-semibold text-2xl text-text-dim">
            {studio.name.charAt(0).toUpperCase()}
          </span>
        )}
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 font-semibold text-sm text-text leading-tight">
          {studio.name}
        </p>
        <p className="mt-1 text-text-dim text-xs tabular-nums">
          {studio.games_count} jeu{studio.games_count > 1 ? "x" : ""}
        </p>
      </div>
    </Link>
  );
}

interface LetterSectionProps {
  letter: string;
  studios: Array<Company & { slug: string }>;
  matchesSearch: (s: Company & { slug: string }) => boolean;
  hasSearch: boolean;
}

function LetterSection({ letter, studios, matchesSearch, hasSearch }: LetterSectionProps) {
  const visibleCount = hasSearch ? studios.filter(matchesSearch).length : studios.length;
  // Si filtré et aucun match dans ce groupe : on cache complètement (mais
  // les <Link> restent dans le DOM pour le SEO côté contenu de page).
  // En no-search : on rend toujours toute la section.
  return (
    <div className={cn("mb-8", hasSearch && visibleCount === 0 && "hidden")}>
      {/* Letter header sticky : reste accroché sous le Header (z-40) +
       *  GameSectionNav-equivalent absent ici, mais le scroll-padding-top
       *  global (120px) garantit qu'on ne saute pas dessous. */}
      <h3 className="sticky top-14 z-10 mb-3 border-bg-divider/40 border-b bg-bg/75 py-2 font-bold text-2xl text-text backdrop-blur-xl">
        <span className="bg-gradient-to-r from-accent-from to-accent-to bg-clip-text text-transparent">
          {letter}
        </span>
        <span className="ml-2 font-normal text-text-dim text-sm tabular-nums">
          {visibleCount}
        </span>
      </h3>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {studios.map((studio) => (
          <li
            key={studio.id}
            className={cn(hasSearch && !matchesSearch(studio) && "hidden")}
          >
            <StudioListCard studio={studio} />
          </li>
        ))}
      </ul>
    </div>
  );
}

interface StudioListCardProps {
  studio: Company & { slug: string };
}

function StudioListCard({ studio }: StudioListCardProps) {
  return (
    <Link
      to={`/studios/${studio.slug}`}
      className="group/row flex items-center gap-3 rounded-lg border border-bg-divider/20 bg-bg-elevated/40 px-3 py-2.5 transition-all hover:border-bg-divider/50 hover:bg-bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/60"
    >
      <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-bg-elevated ring-1 ring-bg-divider/30">
        {studio.logo_url ? (
          <img
            src={studio.logo_url}
            alt=""
            className="size-full object-contain"
            loading="lazy"
          />
        ) : (
          <span className="font-semibold text-text-dim text-xs">
            {studio.name.charAt(0).toUpperCase()}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-sm text-text">{studio.name}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-text-dim text-xs">
          {studio.country?.flag_url ? (
            <img
              src={studio.country.flag_url}
              alt={studio.country.name ?? ""}
              className="size-3.5 rounded-[2px]"
              loading="lazy"
            />
          ) : null}
          {studio.founded_year ? (
            <>
              {studio.country?.flag_url ? <span aria-hidden="true">·</span> : null}
              <span className="tabular-nums">{studio.founded_year}</span>
            </>
          ) : null}
          {studio.games_count > 0 ? (
            <>
              {(studio.country?.flag_url || studio.founded_year) ? (
                <span aria-hidden="true">·</span>
              ) : null}
              <span className="tabular-nums">
                {studio.games_count} jeu{studio.games_count > 1 ? "x" : ""}
              </span>
            </>
          ) : null}
        </p>
      </div>
      {studio.status && studio.status !== "ACTIVE" ? (
        <StudioStatusBadge status={studio.status} className="shrink-0" />
      ) : null}
    </Link>
  );
}
