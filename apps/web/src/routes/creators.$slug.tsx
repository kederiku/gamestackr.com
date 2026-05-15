import { motion } from "framer-motion";
import { PackageX } from "lucide-react";
import { useEffect, useMemo } from "react";
import { Link, useParams } from "react-router";
import { useCreator, usePlaylistsByCreatorInfinite } from "@/api/queries";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/Breadcrumbs";
import { CreatorHero } from "@/components/creator/CreatorHero";
import { CreatorPlaylistsSection } from "@/components/creator/CreatorPlaylistsSection";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { Skeleton } from "@/components/Skeleton";
import { StructuredData } from "@/components/StructuredData";
import { buildBreadcrumbList, buildPersonSchema } from "@/lib/schemas";
import { formatDurationLong } from "@/lib/duration";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function CreatorRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: creator, isLoading, isError } = useCreator(slug);
  // Infinite query auto-paginée : on charge toutes les pages au mount pour
  // que le sort/filtre client porte sur l'ensemble (sinon ils seraient
  // appliqués uniquement aux 20 premières playlists). Acceptable jusqu'à
  // ~200 playlists par créateur — au-delà il faudra basculer le sort/filtre
  // côté API.
  const {
    data: playlistsData,
    isError: isPlaylistsError,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = usePlaylistsByCreatorInfinite(creator?.id);

  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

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

  // Déduit la liste des jeux uniques couverts par le creator + stats par
  // jeu (videoCount, totalSeconds cumulés sur toutes les playlists du
  // creator pour ce jeu). Dédoublonné par game.slug, trie alpha.
  const uniqueGames = useMemo(() => {
    const acc = new Map<
      string,
      {
        id: number;
        name: string;
        slug: string;
        assets: typeof playlists[number]["game"]["assets"];
        videoCount: number;
        totalSeconds: number;
      }
    >();
    for (const p of playlists) {
      if (!p.game?.slug) continue;
      const entry = acc.get(p.game.slug);
      const videoCount = p.videos.length;
      const totalSeconds = p.videos.reduce((s, v) => s + v.duration_seconds, 0);
      if (entry) {
        entry.videoCount += videoCount;
        entry.totalSeconds += totalSeconds;
      } else {
        acc.set(p.game.slug, {
          id: p.game.id,
          name: p.game.name,
          slug: p.game.slug,
          assets: p.game.assets,
          videoCount,
          totalSeconds,
        });
      }
    }
    return Array.from(acc.values()).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  }, [playlists]);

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

        {/* Section "Jeux couverts" — apparaît seulement si ≥ 2 jeux uniques
         *  (1 seul = la fiche playlist ci-dessous suffit). Donne une vue
         *  d'ensemble visuelle avant le détail. */}
        {uniqueGames.length >= 2 ? (
          <section className="mt-10">
            <header className="mb-3 flex items-baseline justify-between">
              <h2 className="font-semibold text-text text-xl tracking-tight sm:text-2xl">
                Jeux couverts{" "}
                <span className="ml-1 font-normal text-text-dim text-base tabular-nums">
                  ({uniqueGames.length})
                </span>
              </h2>
            </header>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
              {uniqueGames.map((g) => (
                <div key={g.id} className="flex flex-col">
                  <GameCardGrid slug={g.slug} name={g.name} assets={g.assets} />
                  <p className="mt-0.5 text-text-dim text-xs tabular-nums">
                    {g.videoCount} vidéo{g.videoCount > 1 ? "s" : ""} ·{" "}
                    {formatDurationLong(g.totalSeconds)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Section "Playlists" enrichie : tri + filtre par jeu */}
        <div className="mt-10">
          {isPlaylistsError ? (
            <EmptyState
              icon={PackageX}
              title="Erreur de chargement"
              description="Impossible de récupérer les playlists du créateur."
            />
          ) : playlists.length === 0 ? (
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
            <CreatorPlaylistsSection playlists={playlists} uniqueGames={uniqueGames} />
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

      {/* Jeux couverts skeleton : grid 6 cols comme la section réelle. */}
      <div className="mt-10">
        <Skeleton className="mb-3 h-7 w-48" />
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
          {Array.from({ length: 6 }).map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: skeleton placeholders
            <Skeleton key={i} className="aspect-[2/3] w-full" />
          ))}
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
