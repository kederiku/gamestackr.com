import type { components } from "@gamestackr/api-types";
import { ArrowDownAZ, Clock } from "lucide-react";
import { useMemo, useState } from "react";
import { usePlaylistsByGame } from "@/api/queries";
import { LoadingSpinner } from "./LoadingSpinner";
import { PlaylistAccordion } from "./PlaylistAccordion";

type Playlist = components["schemas"]["Playlist"];
type SortKey = "recent" | "alpha";

interface PlaylistsSectionProps {
  gameId: number;
}

/**
 * Section "Let's Play" de la fiche jeu — stack de PlaylistAccordion + toggle sort.
 *
 * WHY : utilisé par `SectionPlaylists` de la fiche jeu (wrapper qui décide
 *   d'afficher cette section ou un EmptyState selon `data.results.length`).
 *   Le titre h2 "Let's Play (N)" est rendu directement par la route
 *   `games.$slug.tsx`, ce composant fournit uniquement le toggle de sort
 *   à droite + la liste. Sort CÔTÉ CLIENT (vs côté serveur pour la page
 *   créateur où la liste peut faire des centaines d'items) : sur une
 *   fiche jeu individuelle, la liste de playlists est typiquement < 20
 *   items et déjà chargée. Refetch côté serveur = overkill.
 * STRUCTURE :
 *   - `usePlaylistsByGame(gameId)` (TanStack Query)
 *   - Local state `sort` ("recent" | "alpha")
 *   - `useMemo` qui trie la liste selon `sort` (created_at desc ou alpha fr)
 *   - Toggle compact en haut-droite (Clock icône / ArrowDownAZ icône)
 *   - Stack vertical de `PlaylistAccordion` (variant default "creator")
 *   - Empty return null (les vraies empty sont gérées par `SectionPlaylists`)
 * VARIANT : `PlaylistAccordion` rendu en `variant="creator"` (default) →
 *   header avatar+nom du créateur. La fiche créateur utilise le variant
 *   "game" pour montrer le jeu à la place.
 * DEPS : `usePlaylistsByGame`, `LoadingSpinner`, `PlaylistAccordion`,
 *   icônes Lucide.
 */
export function PlaylistsSection({ gameId }: PlaylistsSectionProps) {
  const [sort, setSort] = useState<SortKey>("recent");
  const { data, isLoading } = usePlaylistsByGame(gameId);

  const playlists: Playlist[] = useMemo(() => {
    if (!data?.results) return [];
    const sorted = [...data.results];
    if (sort === "alpha") {
      sorted.sort((a, b) => a.name.localeCompare(b.name, "fr"));
    } else {
      sorted.sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
    }
    return sorted;
  }, [data, sort]);

  if (isLoading) {
    return (
      <div className="mt-7 flex justify-center">
        <LoadingSpinner size="sm" />
      </div>
    );
  }

  if (playlists.length === 0) return null;

  return (
    <div>
      {/* Pas de <h2> ici : le titre "Let's Play" est rendu au niveau section
       * dans la route (cf. games.$slug.tsx). On garde uniquement le toggle de
       * tri, aligné à droite. */}
      <div className="-mt-1 mb-4 flex justify-end">
        <button
          type="button"
          onClick={() => setSort((s) => (s === "recent" ? "alpha" : "recent"))}
          className="inline-flex h-8 items-center gap-1.5 rounded-pill border border-white/[0.06] bg-white/[0.04] px-3 font-medium font-mono text-[12px] text-text-muted tracking-[0.02em] transition-colors hover:border-white/10 hover:bg-white/[0.07] hover:text-text"
        >
          {sort === "recent" ? (
            <Clock size={13} strokeWidth={2} aria-hidden="true" />
          ) : (
            <ArrowDownAZ size={13} strokeWidth={2} aria-hidden="true" />
          )}
          {sort === "recent" ? "Récents" : "A → Z"}
        </button>
      </div>
      <div className="space-y-3">
        {playlists.map((playlist) => (
          <PlaylistAccordion key={playlist.id} playlist={playlist} />
        ))}
      </div>
    </div>
  );
}
