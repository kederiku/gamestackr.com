import { motion } from "framer-motion";
import { PackageX } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import {
  useCreator,
  useCreatorGames,
  usePlaylistsByCreatorInfinite,
} from "@/api/queries";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/Breadcrumbs";
import { CreatorHero } from "@/components/creator/CreatorHero";
import {
  CreatorPlaylistsSection,
  type SortKey,
} from "@/components/creator/CreatorPlaylistsSection";
import { EmptyState } from "@/components/EmptyState";
import { Skeleton } from "@/components/Skeleton";
import { StructuredData } from "@/components/StructuredData";
import { buildBreadcrumbList, buildPersonSchema } from "@/lib/schemas";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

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
 *   - StructuredData : Person + BreadcrumbList JSON-LD
 *   - Breadcrumbs
 *   - CreatorHero (avatar + nom + bio + CTA YouTube)
 *   - CreatorPlaylistsSection (sort/filtre/scroll infini, mode contrôlé)
 *   - Empty state si aucune playlist (basé sur stat backend `playlists_count`)
 * DEPS :
 *   - `useCreator(slug)` + `useCreatorGames(slug)` (index complet pour autocomplete)
 *   - `usePlaylistsByCreatorInfinite(creatorId, { ordering, gameId })`
 */
export default function CreatorRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: creator, isLoading, isError } = useCreator(slug);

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
  } = usePlaylistsByCreatorInfinite(creator?.id, {
    ordering: sortToOrdering(sort),
    gameId: gameFilter,
  });

  // Index complet des jeux couverts par le créateur — endpoint dédié
  // (non paginé) pour que l'autocomplete connaisse tous les jeux même si
  // les playlists correspondantes ne sont pas encore chargées.
  const { data: creatorGames } = useCreatorGames(creator?.slug);
  const uniqueGames = useMemo(
    () =>
      (creatorGames ?? []).map((g) => ({
        id: g.id,
        name: g.name,
        slug: g.slug ?? "",
      })),
    [creatorGames],
  );

  useDocumentMeta({
    title: creator?.name,
    description: creator ? `Les Let's Play de ${creator.name} sur gamestackr.` : undefined,
    ogImage: creator?.avatar_url,
    ogType: "article",
  });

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

  const canonicalUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/creators/${creator.slug}`
      : `/creators/${creator.slug}`;

  const breadcrumbs: BreadcrumbItem[] = [
    { name: "Accueil", path: "/" },
    { name: creator.name },
  ];

  return (
    <div className="pb-12">
      <StructuredData data={buildPersonSchema(creator, canonicalUrl)} />
      <StructuredData
        data={buildBreadcrumbList(
          breadcrumbs.map((b) => ({
            name: b.name,
            path: b.path ?? `/creators/${creator.slug}`,
          })),
        )}
      />
      <Breadcrumbs items={breadcrumbs} />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="mx-auto max-w-5xl px-4 pt-4 sm:px-6 lg:px-8"
      >
        <CreatorHero creator={creator} />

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
      </motion.div>
    </div>
  );
}

function CreatorSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-6 pb-12 sm:px-6 lg:px-8">
      {/* Header skeleton : avatar à gauche, infos à droite (cohérent
       *  avec CreatorHero post-load — anti-CLS). */}
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
        <Skeleton className="size-[120px] shrink-0 rounded-full" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-4 w-80" />
          <Skeleton className="h-10 w-44 rounded-button" />
        </div>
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
