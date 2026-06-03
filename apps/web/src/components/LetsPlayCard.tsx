import type { components } from "@gamestackr/api-types";
import { CATEGORY_LABELS } from "@gamestackr/utils";
import { memo } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";
import { GameImage } from "./GameImage";

type Asset = components["schemas"]["Asset"];
type CategoryEnum = components["schemas"]["CategoryEnum"];

interface LetsPlayCardProps {
  slug: string;
  name: string;
  assets?: Asset[];
  year?: number | null;
  category?: CategoryEnum | null;
  /** ID de la playlist source — sert à construire l'URL du lecteur. */
  playlistId: number;
  /** YouTube ID de la 1ʳᵉ vidéo de la playlist (ordre ascendant). */
  firstVideoYoutubeId: string;
  className?: string;
}

/**
 * Variante de GameCard pour les rangs creator : clic = ouverture directe de
 * la 1ʳᵉ vidéo du let's play, pas de la fiche jeu.
 *
 * WHY : dans un rang creator, l'utilisateur s'intéresse au contenu vidéo de
 *   ce creator sur ce jeu — pas à la fiche jeu (qui agrège tous les creators).
 *   Visuellement identique à GameCard pour ne pas casser la cohérence du
 *   carrousel ; le contexte (titre du rang = nom du creator) suffit à
 *   indiquer la nature let's play.
 * STRUCTURE :
 *   - Link vers `/playlists/:id/videos/:youtubeId` (aria-label explicite)
 *   - Poster 2:3 identique à GameCard
 *   - Chip catégorie top-right + strip année bottom-left (idem GameCard)
 *   - Titre = nom du jeu (l'utilisateur reconnaît le jeu)
 */
function LetsPlayCardImpl({
  slug,
  name,
  assets,
  year,
  category,
  playlistId,
  firstVideoYoutubeId,
  className,
}: LetsPlayCardProps) {
  const categoryLabel = category ? CATEGORY_LABELS[category] : undefined;
  return (
    <Link
      to={`/playlists/${playlistId}/videos/${firstVideoYoutubeId}`}
      aria-label={`Regarder le let's play de ${name}`}
      className={cn(
        "group/card block",
        "transition-transform duration-200 ease-[var(--ease-out)]",
        "hover:-translate-y-1 active:translate-y-0",
        className,
      )}
    >
      <div
        className={cn(
          "relative aspect-[2/3] overflow-hidden rounded-card bg-bg-card",
          "ring-1 ring-white/[0.06]",
          "transition-[box-shadow] duration-200 ease-[var(--ease-out)]",
          "group-hover/card:ring-white/[0.14]",
        )}
      >
        <GameImage
          slug={slug}
          name={name}
          assets={assets}
          aspectRatio="portrait"
          className="size-full rounded-none"
        />

        <div
          aria-hidden="true"
          className="card-vignette pointer-events-none absolute inset-0 z-[1]"
        />

        {categoryLabel ? (
          <span
            data-kind="category"
            className={cn(
              "absolute top-2 right-2 z-[2]",
              "rounded-pill bg-black/55 px-1.5 py-px backdrop-blur-sm",
              "font-medium font-mono text-[10px] text-text uppercase tracking-[0.06em]",
            )}
          >
            {categoryLabel}
          </span>
        ) : null}

        {year ? (
          <span
            aria-hidden="true"
            className={cn(
              "absolute bottom-2 left-2 z-[2]",
              "rounded-pill bg-black/55 px-1.5 py-px backdrop-blur-sm",
              "font-mono text-[10px] text-text tabular-nums tracking-[0.02em]",
            )}
          >
            {year}
          </span>
        ) : null}
      </div>

      <p className="mt-2.5 truncate font-medium text-[13px] text-text leading-[1.35] -tracking-[0.005em]">
        {name}
      </p>
    </Link>
  );
}

export const LetsPlayCard = memo(LetsPlayCardImpl);
