import { queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { canonicalUrl } from "@gamestackr/constants";
import { HydrationBoundary } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { PackageX } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "@/api/queries";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { CreatorFAQ } from "@/components/creator/CreatorFAQ";
import { CreatorHero } from "@/components/creator/CreatorHero";
import {
  CreatorPlaylistsSection,
  type SortKey,
} from "@/components/creator/CreatorPlaylistsSection";
import { CreatorStatBanner } from "@/components/creator/CreatorStatBanner";
import { EmptyState } from "@/components/EmptyState";
import { Skeleton } from "@/components/Skeleton";
import { buildCreatorFAQ } from "@/lib/creatorFaq";
import { prefetchDetail } from "@/lib/routeData";
import { pageMeta } from "@/lib/routeMeta";
import { buildBreadcrumbList, buildFAQPageSchema, buildPersonSchema } from "@/lib/schemas";
import type { Route } from "./+types/creators.$slug";

export { publicCacheHeaders as headers } from "@/lib/routeHeaders";

type Creator = components["schemas"]["Creator"];

/** Loader — prefetch le créateur au build + déshydrate (cf. games.$slug). */
export const loader = ({ params }: Route.LoaderArgs) =>
  prefetchDetail<Creator>(queryKeys.creators.detail, "creators", params.slug);

/** Head au build : Person + BreadcrumbList JSON-LD. */
export function meta({ data }: Route.MetaArgs) {
  const creator = data?.data;
  if (!creator) {
    return pageMeta({
      title: "Créateur introuvable",
      description: "Ce créateur n'existe pas ou a été retiré.",
    });
  }
  const canonical = canonicalUrl(`/creators/${creator.slug}`);
  const faq = buildCreatorFAQ(creator);
  return pageMeta({
    title: creator.name,
    description: `Les Let's Play de ${creator.name} sur Gamestackr.`,
    canonical,
    ogImage: creator.avatar_url ?? undefined,
    ogType: "article",
    jsonLd: [
      buildPersonSchema(creator, canonical),
      buildBreadcrumbList([
        { name: "Accueil", path: "/" },
        { name: creator.name, path: `/creators/${creator.slug}` },
      ]),
      // FAQPage uniquement si on a des Q/R (cohérent avec le bloc visible).
      ...(faq.length > 0 ? [buildFAQPageSchema(faq)] : []),
    ],
  });
}

/** Mapping SortKey UI → string `?ordering=` du PlaylistViewSet.
 *  - "recent"   : tri default backend, on n'envoie rien (le default = -created_at)
 *  - "alpha"    : par nom du jeu (game__name) — tie-breaker name côté backend
 *  - "duration" : par durée totale cumulée décroissante
 */
function sortToOrdering(sort: SortKey): string | undefined {
  switch (sort) {
    case "alpha":
      return "game__name";
    case "duration":
      return "-total_duration_seconds";
    default:
      return undefined;
  }
}

/**
 * Page créateur — fiche d'un YouTuber + ses playlists Let's Play.
 *
 * WHY : valorise les creators couverts par l'app — hero (avatar + bio +
 *   stats) puis liste de leurs playlists avec sort + filtre par jeu. Le
 *   tri et le filtre paramètrent la requête backend (pas un slice client),
 *   donc lifted ici pour passer à la query.
 * STRUCTURE :
 *   - Head SEO (Person + BreadcrumbList + FAQPage JSON-LD) émis côté serveur
 *     via le `meta` export de la route
 *   - Breadcrumbs
 *   - CreatorHero (avatar + nom + bio + CTA YouTube)
 *   - CreatorPlaylistsSection (sort/filtre/scroll infini, mode contrôlé)
 *   - Empty state si aucune playlist (basé sur stat backend `playlists_count`)
 * DEPS :
 *   - `api.useCreator(slug)` + `api.useCreatorGames(slug)` (index complet pour autocomplete)
 *   - `api.usePlaylistsByCreatorInfinite(creatorId, { ordering, gameId })`
 */
function CreatorContent() {
  const { slug } = useParams<{ slug: string }>();
  const { data: creator, isLoading, isError } = api.useCreator(slug);
  // Respecte `prefers-reduced-motion` : on neutralise l'animation d'entrée.
  const reduceMotion = useReducedMotion();

  // Sort + filtre lifted ici parce qu'ils paramètrent la requête backend.
  // L'UI (toggle sort + autocomplete) vit dans CreatorPlaylistsSection en
  // mode contrôlé.
  const [sort, setSort] = useState<SortKey>("recent");
  const [gameFilter, setGameFilter] = useState<number | null>(null);

  const {
    data: playlistsData,
    isError: isPlaylistsError,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = api.usePlaylistsByCreatorInfinite(creator?.id, {
    ordering: sortToOrdering(sort),
    gameId: gameFilter,
  });

  // Index complet des jeux couverts par le créateur — endpoint dédié
  // (non paginé) pour que l'autocomplete connaisse tous les jeux même si
  // les playlists correspondantes ne sont pas encore chargées.
  const { data: creatorGames } = api.useCreatorGames(creator?.slug);
  const uniqueGames = useMemo(
    () =>
      (creatorGames ?? []).map((g) => ({
        id: g.id,
        name: g.name,
        slug: g.slug ?? "",
      })),
    [creatorGames],
  );

  const playlists = useMemo(
    () => playlistsData?.pages.flatMap((p) => p.results) ?? [],
    [playlistsData],
  );
  // `count` = total servi par DRF pour la query courante (donc tient
  // compte du filtre `?game=`). Le header "Playlists (N)" affiche ce
  // total — quand un filtre est actif, c'est le total *filtré* (ce que
  // le banner reflète déjà).
  const totalCount = playlistsData?.pages[0]?.count ?? playlists.length;

  // Pour distinguer "créateur sans aucune playlist" (empty global) de
  // "playlists existantes mais filtre exclut tout", on s'appuie sur la
  // stat backend `playlists_count` (cf. CreatorSerializer annoté).
  const hasAnyPlaylist = (creator?.playlists_count ?? 0) > 0;

  if (isLoading) {
    return <CreatorSkeleton />;
  }

  if (isError || !creator) {
    return (
      <EmptyState
        icon={PackageX}
        title="Créateur introuvable"
        description="Ce créateur n'existe pas ou a été retiré."
        fullHeight
      />
    );
  }

  const breadcrumbs: BreadcrumbItem[] = [{ name: "Accueil", path: "/" }, { name: creator.name }];

  return (
    <div className="pb-12">
      {/* Head + JSON-LD (Person + BreadcrumbList) émis au build via `meta`. */}
      <Breadcrumbs items={breadcrumbs} />

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.3, ease: "easeOut" }}
        className="mx-auto max-w-[1680px] px-4 pt-4 sm:px-6 lg:px-8"
      >
        <CreatorHero creator={creator} />

        {/* Stats inline (Playlists / Vidéos / Durée / Jeux) sous le hero,
         *  séparées par un border-t. Cohérent avec StudioStatBanner.
         *  Rendu uniquement si au moins une stat est > 0 (graceful empty). */}
        <section className="mt-10">
          <CreatorStatBanner creator={creator} />
        </section>

        {/* Section "Playlists" : sort/filtre/scroll infini server-driven. */}
        <div className="mt-10">
          {isPlaylistsError ? (
            <EmptyState
              icon={PackageX}
              title="Erreur de chargement"
              description="Impossible de récupérer les playlists du créateur."
            />
          ) : !hasAnyPlaylist ? (
            <EmptyState
              icon={PackageX}
              title="Aucune playlist"
              description="Ce créateur n'a pas encore de playlist enregistrée."
              action={
                <Link
                  to="/browse"
                  className="inline-flex h-10 items-center gap-2 rounded-button bg-bg-chip px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip-active"
                >
                  Explorer le catalogue
                </Link>
              }
            />
          ) : (
            <CreatorPlaylistsSection
              playlists={playlists}
              uniqueGames={uniqueGames}
              totalCount={totalCount}
              sort={sort}
              onSortChange={setSort}
              gameFilter={gameFilter}
              onGameFilterChange={setGameFilter}
              hasNextPage={Boolean(hasNextPage)}
              isFetchingNextPage={isFetchingNextPage}
              onLoadMore={fetchNextPage}
            />
          )}
        </div>

        {/* FAQ factuelle (stats créateur) — doit refléter le FAQPage JSON-LD du
         *  `meta`. `null` si le créateur n'a pas de stats (pas de FAQ vide). */}
        <CreatorFAQ items={buildCreatorFAQ(creator)} />
      </motion.div>
    </div>
  );
}

function CreatorSkeleton() {
  return (
    <div className="mx-auto max-w-[1680px] px-4 pt-6 pb-12 sm:px-6 lg:px-8">
      {/* Hero skeleton : avatar 160 à gauche + bloc texte. Anti-CLS aligné
       *  sur le hero post-load (eyebrow + h1 gros + CTA pill). */}
      <div className="flex flex-col items-center gap-7 sm:flex-row sm:items-start sm:gap-10">
        <Skeleton className="size-[160px] shrink-0 rounded-full" />
        <div className="flex w-full flex-1 flex-col gap-4 sm:items-start">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-14 w-72 sm:h-20" />
          <Skeleton className="mt-2 h-10 w-48 rounded-pill" />
        </div>
      </div>

      {/* Stats banner skeleton : 4 stats inline avec border-t. */}
      <div className="mt-10 flex flex-wrap gap-x-10 gap-y-6 border-white/[0.06] border-t pt-8 sm:gap-x-12">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <Skeleton className="h-7 w-12 sm:h-8 sm:w-14" />
            <Skeleton className="h-3 w-16" />
          </div>
        ))}
      </div>

      {/* Playlists skeleton */}
      <div className="mt-10 space-y-3">
        <Skeleton className="mb-3 h-7 w-32" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[72px] rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

/** Route créateur — hydrate le cache du loader puis rend le contenu. */
export default function CreatorRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <CreatorContent />
    </HydrationBoundary>
  );
}
