import { hasSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { Compass, Play } from "lucide-react";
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
  /** Label age rating ("PEGI 18") — optionnel. */
  ageRatingLabel?: string;
  /** Franchise principale (CTA secondaire) — optionnelle. */
  primaryFranchise?: Franchise;
}

/**
 * Bloc texte du hero (eyebrow + titre + méta + description + CTAs). Rendu
 * présentationnel pur : le wrapper `motion.div` (crossfade) reste dans
 * `HomeHero`. Extrait pour alléger l'orchestrateur.
 */
export function HeroContent({
  current,
  description,
  developer,
  totalHours,
  ageRatingLabel,
  primaryFranchise,
}: HeroContentProps) {
  const eyebrowLabel = buildEyebrow({
    year: current.first_release_year ?? undefined,
    developer,
    franchiseName: primaryFranchise?.name,
  });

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
      {/* Eyebrow : dot pulsant + label mono uppercase tracking-wide. */}
      <div className="mb-4 inline-flex items-center gap-2.5 font-medium font-mono text-[11px] text-text uppercase tracking-[0.12em]">
        <span
          aria-hidden="true"
          className="size-1.5 animate-[pulse-dot_2.4s_ease-in-out_infinite] rounded-full bg-accent-to shadow-[0_0_8px_rgba(168,85,247,0.65)]"
        />
        {eyebrowLabel}
      </div>

      {/* Titre display : très grand, line-height tight, max-w pour éviter une
       *  ligne unique qui s'étire sur tout le viewport. */}
      <h1 className="text-shadow-hero font-display font-semibold text-[clamp(2.5rem,6.5vw,5.25rem)] text-text leading-[0.95] -tracking-[0.035em]">
        {current.name}
      </h1>

      <HeroMetaLine
        year={current.first_release_year ?? undefined}
        developer={developer}
        totalHours={totalHours}
        ageRatingLabel={ageRatingLabel}
      />

      {/* Description longue depuis GameDetail. Max 3 lignes en clamp pour
       *  éviter un mur de texte. Skip si description vide. */}
      {description ? (
        <p className="mt-5 max-w-[560px] text-shadow-card text-[15px] text-text-muted leading-[1.55] line-clamp-3 sm:text-base">
          {description}
        </p>
      ) : null}

      {/* CTAs — primaire gradient + secondaire glass + bookmark icon
       *  (placeholder, pas encore branché sur un store). */}
      <div className="mt-7 flex flex-wrap items-center gap-3">
        {/* CTA primaire masqué si le jeu n'a pas de slug : éviter un lien
         *  cassé vers `/games/undefined`. */}
        {hasSlug(current) ? (
          <Link
            to={`/games/${current.slug}`}
            className="inline-flex h-[52px] items-center gap-2 rounded-button bg-gradient-to-br from-accent-from to-accent-to px-7 font-medium text-[15px] text-white shadow-[0_4px_16px_rgba(124,58,237,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all hover:brightness-110 active:translate-y-px"
          >
            <Play size={18} strokeWidth={0} fill="currentColor" aria-hidden="true" />
            <span>Voir la fiche</span>
          </Link>
        ) : null}
        {/* CTA secondaire ghost : pointe vers la franchise du jeu si existante
         *  (priorité éditoriale), sinon fallback "Explorer le catalogue". */}
        {primaryFranchise ? (
          <Link
            to={`/franchises/${primaryFranchise.slug}`}
            className="inline-flex h-[52px] items-center gap-2 rounded-button border border-white/10 bg-white/10 px-6 font-medium text-[15px] text-text backdrop-blur-md transition-colors hover:border-white/15 hover:bg-white/15 active:translate-y-px"
          >
            <Compass size={16} strokeWidth={2} aria-hidden="true" />
            <span>Découvrir la franchise</span>
          </Link>
        ) : (
          <Link
            to="/browse"
            className="inline-flex h-[52px] items-center gap-2 rounded-button border border-white/10 bg-white/10 px-6 font-medium text-[15px] text-text backdrop-blur-md transition-colors hover:border-white/15 hover:bg-white/15 active:translate-y-px"
          >
            <Compass size={16} strokeWidth={2} aria-hidden="true" />
            <span>Explorer le catalogue</span>
          </Link>
        )}
        {/* Bouton favori icon-only — sauvegarde le jeu à l'affiche (anonyme via
         *  localStorage, migré au login). size-[52px] : aligné sur la hauteur
         *  des CTA de cette rangée (le variant icon fait size-11 par défaut). */}
        <FavoriteButton entry={gameFavorite} variant="icon" className="size-[52px]" />
      </div>
    </>
  );
}

/** Construit le label eyebrow du hero — heuristique éditoriale simple sans
 *  champ `editorial_label` côté API. */
function buildEyebrow({
  year,
  developer,
  franchiseName,
}: {
  year?: number;
  developer?: string;
  franchiseName?: string;
}): string {
  const currentYear = new Date().getFullYear();
  if (year && year >= currentYear - 1) return "À l'affiche · Nouveauté";
  if (franchiseName) return `Franchise · ${franchiseName}`;
  if (developer) return `Du studio · ${developer}`;
  return "À l'affiche · Tendance";
}

/** Ligne meta enrichie sous le titre — year · studio · durée · age rating.
 *  Items conditionnels (skip si valeur absente). */
function HeroMetaLine({
  year,
  developer,
  totalHours,
  ageRatingLabel,
}: {
  year?: number;
  developer?: string;
  totalHours: number | null;
  ageRatingLabel?: string;
}) {
  const parts: string[] = [];
  if (year) parts.push(String(year));
  if (developer) parts.push(developer);
  if (totalHours) parts.push(`${totalHours}h de Let's Play`);
  if (ageRatingLabel) parts.push(ageRatingLabel);

  if (parts.length === 0) return null;

  return (
    <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 font-medium font-mono text-[12px] text-text-muted tracking-[0.04em]">
      {parts.map((part, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: liste statique d'une ligne meta, pas de réordering
        <span key={`${i}-${part}`} className="inline-flex items-center gap-4">
          {i > 0 ? (
            <span aria-hidden="true" className="text-text-faint">
              ·
            </span>
          ) : null}
          <span>{part}</span>
        </span>
      ))}
    </div>
  );
}
