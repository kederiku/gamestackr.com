import { hasSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { ArrowUpRight, Clock3, Layers, Play } from "lucide-react";
import { Link } from "react-router";
import { FavoriteButton } from "@/components/FavoriteButton";
import type { FavoriteEntry } from "@/favorites/useFavorites";

type GameList = components["schemas"]["Game"];
type Franchise = components["schemas"]["Franchise"];

interface HeroContentProps {
  current: GameList;
  /** Description longue (depuis GameDetail) — optionnelle. */
  description?: string | null;
  /** Studio principal résolu côté orchestrateur. */
  developer?: string;
  /** Heures cumulées de Let's Play (null si aucune playlist). */
  totalHours: number | null;
  totalMinutes?: number;
  /** Label age rating ("PEGI 18") — optionnel. */
  ageRatingLabel?: string;
  /** Franchise principale (CTA secondaire) — optionnelle. */
  primaryFranchise?: Franchise;
}

export function HeroContent({
  current,
  description,
  developer,
  totalHours,
  totalMinutes,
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
      <h1 className="font-display font-extrabold text-[clamp(2.375rem,5.25vw,5.375rem)] text-text uppercase leading-[0.94] tracking-[-0.015em]">
        {current.name}
      </h1>
      <HeroMetaLine
        year={current.first_release_year ?? undefined}
        developer={developer}
        totalHours={totalHours}
        totalMinutes={totalMinutes}
        ageRatingLabel={ageRatingLabel}
      />
      {description ? (
        <p className="mt-4 line-clamp-3 max-w-lg text-pretty text-sm text-white/85 leading-relaxed md:text-base">
          {description}
        </p>
      ) : null}
      <div className="mt-5 flex flex-wrap items-center gap-2 sm:mt-6 sm:gap-2.5">
        {hasSlug(current) && (
          <Link
            to={`/games/${current.slug}`}
            className="action-primary min-h-11 px-3 min-[360px]:px-5 sm:min-h-12 sm:px-6 sm:text-[15px]"
          >
            <Play size={18} strokeWidth={0} fill="currentColor" aria-hidden />
            Voir la fiche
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
          className="action-icon border border-white/30 bg-bg/70 hover:text-accent min-[440px]:w-auto min-[440px]:gap-1.5 min-[440px]:border-transparent min-[440px]:bg-transparent min-[440px]:px-2 min-[440px]:hover:bg-transparent"
          title={
            primaryFranchise
              ? `Découvrir la franchise ${primaryFranchise.name}`
              : "Explorer le catalogue"
          }
        >
          <Layers size={18} aria-hidden className="min-[440px]:hidden" />
          <span className="hidden min-[440px]:inline">
            {primaryFranchise ? "Découvrir la franchise" : "Explorer le catalogue"}
          </span>
          <ArrowUpRight size={17} aria-hidden className="hidden min-[440px]:block" />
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
  totalHours,
  totalMinutes,
  ageRatingLabel,
}: {
  year?: number;
  developer?: string;
  totalHours: number | null;
  totalMinutes?: number;
  ageRatingLabel?: string;
}) {
  if (!year && !developer && !totalHours && !totalMinutes && !ageRatingLabel) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-2 font-medium text-xs sm:gap-x-3 text-text sm:text-sm">
      {year ? <span>{year}</span> : null}
      {developer && <span>{developer}</span>}
      {totalHours || totalMinutes ? (
        <span className="inline-flex items-center gap-1.5">
          <Clock3 size={15} aria-hidden />
          {totalHours ? `${totalHours}h` : `${totalMinutes} min`} de Let's Play
        </span>
      ) : null}
      {ageRatingLabel && (
        <span className="rounded border border-white/40 px-1 py-0.5 text-[11px] sm:px-1.5 sm:text-xs">
          {ageRatingLabel}
        </span>
      )}
    </div>
  );
}
