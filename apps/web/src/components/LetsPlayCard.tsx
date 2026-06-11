import type { components } from "@gamestackr/api-types";
import { CATEGORY_LABELS } from "@gamestackr/utils";
import { Play } from "lucide-react";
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
 *   Même poster 2:3 que GameCard (cohérence des grilles/carrousels), MAIS une
 *   pastille de LECTURE centrée signale qu'il s'agit d'une VIDÉO (Let's Play),
 *   pas d'une fiche jeu statique — indispensable quand jeux et playlists
 *   coexistent dans une même grille (ex: page favoris).
 * STRUCTURE :
 *   - Link vers `/playlists/:id/videos/:youtubeId` (aria-label explicite)
 *   - Poster 2:3 + pastille play centrée (révélée au survol/focus sur desktop,
 *     toujours visible en touch)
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

        {/* Pastille de lecture — signale que cette card est une VIDÉO (Let's
         *  Play), à la différence d'une GameCard (fiche jeu) qui n'en a pas.
         *  Révélée au survol/focus sur les appareils à pointeur ; toujours
         *  visible en touch (pas de hover → seul indice qu'on ouvre une vidéo). */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center"
        >
          <span
            className={cn(
              "flex size-11 items-center justify-center rounded-full",
              "bg-black/55 text-white shadow-lg ring-1 ring-white/25 backdrop-blur-sm",
              "transition-[transform,background-color,opacity] duration-200 ease-[var(--ease-out)]",
              "[@media(hover:hover)]:opacity-0",
              "group-hover/card:scale-110 group-hover/card:bg-accent-to/85 group-hover/card:opacity-100",
              "group-focus-visible/card:opacity-100",
            )}
          >
            <Play size={18} strokeWidth={0} fill="currentColor" className="ml-0.5" />
          </span>
        </span>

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
