import { ChevronLeft, ExternalLink, PackageX } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { useCreator, usePlaylistsByCreator } from "@/api/queries";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/Breadcrumbs";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { EmptyState } from "@/components/EmptyState";
import { PlaylistAccordion } from "@/components/PlaylistAccordion";
import { Skeleton } from "@/components/Skeleton";
import { StructuredData } from "@/components/StructuredData";
import { buildBreadcrumbList, buildPersonSchema } from "@/lib/schemas";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function CreatorRoute() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { data: creator, isLoading, isError } = useCreator(slug);
  const { data: playlistsData, isError: isPlaylistsError } = usePlaylistsByCreator(creator?.id);

  useDocumentMeta({
    title: creator?.name,
    description: creator ? `Walkthroughs et vidéos de ${creator.name}.` : undefined,
    ogImage: creator?.avatar_url,
    ogType: "article",
  });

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

  const playlists = playlistsData?.results ?? [];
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
      <div className="mx-auto max-w-4xl px-4 pt-2 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-6 flex items-center gap-1 text-sm text-text-muted transition-colors hover:text-text"
      >
        <ChevronLeft size={16} strokeWidth={2} />
        Retour
      </button>

      <header className="flex flex-col items-center text-center">
        <CreatorAvatar name={creator.name} avatarUrl={creator.avatar_url} size={96} />
        <h1 className="mt-4 font-bold text-2xl text-text sm:text-3xl">{creator.name}</h1>
        {creator.channel_url ? (
          <a
            href={creator.channel_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-bg-chip px-3 py-1.5 font-medium text-sm text-text transition-colors hover:bg-bg-chip-active"
          >
            <ExternalLink size={14} strokeWidth={2} />
            Voir sur YouTube
          </a>
        ) : null}
        <p className="mt-3 text-sm text-text-muted">
          {playlists.length} playlist{playlists.length > 1 ? "s" : ""}
        </p>
      </header>

      <div className="mt-8">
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
          />
        ) : (
          <div className="space-y-3">
            {playlists.map((playlist) => (
              <PlaylistAccordion key={playlist.id} playlist={playlist} variant="game" />
            ))}
          </div>
        )}
      </div>
      </div>
    </div>
  );
}

function CreatorSkeleton() {
  return (
    <div className="mx-auto max-w-4xl px-4 pt-6 pb-12 sm:px-6 lg:px-8">
      <Skeleton className="mb-6 h-5 w-20" />
      <div className="flex flex-col items-center text-center">
        <Skeleton className="size-24 rounded-full" />
        <Skeleton className="mt-4 h-7 w-48" />
        <Skeleton className="mt-3 h-8 w-36 rounded-full" />
        <Skeleton className="mt-3 h-4 w-24" />
      </div>
      <div className="mt-8 space-y-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[72px] rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
