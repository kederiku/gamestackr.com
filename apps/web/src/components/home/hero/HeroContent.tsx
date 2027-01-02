import { hasSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { formatDurationLong } from "@gamestackr/utils";
import { ArrowRight, ArrowUpRight, Clock3 } from "lucide-react";
import { Link } from "react-router";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Skeleton } from "@/components/Skeleton";
import type { FavoriteEntry } from "@/favorites/useFavorites";

type GameList = components["schemas"]["Game"];
type Franchise = components["schemas"]["Franchise"];

interface HeroContentProps {
  current: GameList;
  loadingDetail?: boolean;
  /** Description longue (depuis GameDetail) — optionnelle. */
  description?: string | null;
  /** Studio principal résolu côté orchestrateur. */
  developer?: string;
  /** Durée cumulée de Let's Play (null si aucune playlist). */
  totalDurationSeconds: number | null;
  /** Label age rating ("PEGI 18") — optionnel. */
  ageRatingLabel?: string;
  /** Franchise principale (CTA secondaire) — optionnelle. */
  primaryFranchise?: Franchise;
}

export function HeroContent({
  current,
  loadingDetail,
  description,
  developer,
  totalDurationSeconds,
  ageRatingLabel,
  primaryFranchise,
}: HeroContentProps) {
  // Snapshot favori du jeu à l'affiche (bouton « Sauvegarder »).
  const gameFavorite: FavoriteEntry = {
    type: "game",
    targetId: current.id,
    addedAt: "",
    serverId: null,
    game: current,
    video: null,
  };

  return (
    <>
      <h1 className="text-shadow-hero font-display font-extrabold text-[clamp(2.375rem,5.25vw,5.375rem)] text-text uppercase leading-[0.94] tracking-[-0.015em] max-md:min-h-[2lh] max-md:content-end">
        {current.name}
      </h1>
      <HeroMetaLine
        year={current.first_release_year ?? undefined}
        developer={developer}
        totalDurationSeconds={totalDurationSeconds}
        ageRatingLabel={ageRatingLabel}
      />
      {description ? (
        <p className="mt-4 line-clamp-3 max-w-lg text-pretty text-sm text-white/85 leading-relaxed md:text-base">
          {description}
        </p>
      ) : loadingDetail ? (
        <div
          aria-hidden
          className="mt-4 grid h-[3lh] max-w-lg items-center text-sm leading-relaxed md:text-base"
        >
          <Skeleton className="h-3 w-11/12" />
          <Skeleton className="h-3 w-4/5" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ) : null}
      <div className="@container mt-5 flex flex-wrap items-center gap-2 sm:mt-6 sm:gap-2.5">
        {hasSlug(current) && (
          <Link
            to={`/games/${current.slug}`}
            aria-label={`Voir la fiche de ${current.name}`}
            className="action-primary min-h-11 px-3 @max-[260px]:px-2 min-[410px]:px-5 sm:min-h-12 sm:px-6 sm:text-base"
          >
            Voir la fiche
            <ArrowRight size={18} aria-hidden className="@max-[288px]:hidden" />
          </Link>
        )}
        <FavoriteButton entry={gameFavorite} variant="icon" className="size-11 sm:size-12" />
        <Link
          to={primaryFranchise ? `/franchises/${primaryFranchise.slug}` : "/browse"}
          aria-label={
            primaryFranchise
              ? `Découvrir la franchise ${primaryFranchise.name}`
              : "Explorer le catalogue"
          }
          className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-button px-1 font-semibold text-sm text-text @max-[260px]:text-xs hover:text-accent sm:px-2"
          title={
            primaryFranchise
              ? `Découvrir la franchise ${primaryFranchise.name}`
              : "Explorer le catalogue"
          }
        >
          <span className="@min-[450px]:hidden">
            {primaryFranchise ? "Franchise" : "Catalogue"}
          </span>
          <span className="hidden @min-[450px]:inline">
            {primaryFranchise ? "Découvrir la franchise" : "Explorer le catalogue"}
          </span>
          <ArrowUpRight size={17} aria-hidden className="hidden min-[410px]:block" />
        </Link>
      </div>
    </>
  );
}

/** Ligne meta enrichie sous le titre — year · studio · durée · age rating.
 *  Items conditionnels (skip si valeur absente). */
function HeroMetaLine({
  year,
  developer,
  totalDurationSeconds,
  ageRatingLabel,
}: {
  year?: number;
  developer?: string;
  totalDurationSeconds: number | null;
  ageRatingLabel?: string;
}) {
  if (!year && !developer && !totalDurationSeconds && !ageRatingLabel) return null;
  return (
    <div className="mt-4 flex min-h-5 flex-wrap items-center gap-x-2 gap-y-2 font-medium text-xs sm:gap-x-3 text-text sm:text-sm">
      {year ? <span>{year}</span> : null}
      {developer && <span>{developer}</span>}
      {totalDurationSeconds ? (
        <span className="inline-flex items-center gap-1.5">
          <Clock3 size={15} aria-hidden />
          {formatDurationLong(totalDurationSeconds)} de Let's Play
        </span>
      ) : null}
      {ageRatingLabel && (
        <span className="rounded border border-white/40 px-1 py-0.5 text-xs sm:px-1.5">
          {ageRatingLabel}
        </span>
      )}
    </div>
  );
}
