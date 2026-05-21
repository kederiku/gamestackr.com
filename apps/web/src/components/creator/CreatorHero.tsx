import type { components } from "@gamestackr/api-types";
import { ExternalLink } from "lucide-react";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { ICON_SIZE } from "@/lib/icons";

type Creator = components["schemas"]["Creator"];

interface CreatorHeroProps {
  creator: Creator;
}

/**
 * Hero profil créateur — avatar + nom + CTA YouTube. Aligné sur le pattern
 * `StudioHero` (eyebrow mono, h1 display géant, CTA pill bg-bg-card).
 *
 * WHY : pattern Letterboxd "Director" — sobre, métadonnées lisibles, CTA
 *   YouTube cohérent avec le DS. Les stats (playlists, vidéos, durée, jeux)
 *   sont rendues *en dessous* du hero par `<CreatorStatBanner>` (séparées
 *   par un border-t) — identique au pattern Studio. Le hero reste focus
 *   sur l'identité visuelle première.
 * STRUCTURE :
 *   - Layout : avatar 160px (rond) à gauche + bloc texte
 *   - Eyebrow "Creator" font-mono tracking-[0.12em]
 *   - h1 nom display géant (clamp 2.5rem → 4.5rem)
 *   - CTA Chaîne YouTube pill bg-bg-card (style "Site officiel" studio)
 * DEPS :
 *   - Props : `creator` (API Creator)
 *   - `CreatorAvatar` (composant frère), `ICON_SIZE` (lib)
 */
export function CreatorHero({ creator }: CreatorHeroProps) {
  return (
    <header className="flex flex-col items-center gap-7 text-center sm:flex-row sm:items-start sm:gap-10 sm:text-left">
      {/* Avatar 160-180 — plus présent que l'ancien 120 pour matcher la
       *  prestance du logo studio (200 carré). Ring subtle + shadow pour
       *  le décoller du fond. */}
      <div
        className="shrink-0 rounded-full p-1 ring-1 ring-bg-divider/50 shadow-[0_4px_24px_-8px_rgba(0,0,0,0.35)]"
      >
        <CreatorAvatar
          name={creator.name}
          avatarUrl={creator.avatar_url}
          size={160}
        />
      </div>

      <div className="flex min-w-0 max-w-3xl flex-1 flex-col items-center sm:items-start">
        {/* Eyebrow normalisé : font-mono tracking-[0.12em] (DS) au lieu du
         *  tracking-[0.18em] sans mono utilisé avant. */}
        <p className="font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
          Creator
        </p>
        <h1 className="mt-2 font-display font-semibold text-text text-[clamp(2.5rem,5.5vw,4.5rem)] leading-[1] -tracking-[0.035em]">
          {creator.name}
        </h1>

        {/* CTA Chaîne YouTube — style aligné sur "Site officiel" studio :
         *  pill bg-bg-card + ring subtle + hover qui s'éclaire. */}
        {creator.channel_url ? (
          <a
            href={creator.channel_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-pill bg-bg-card px-4 font-medium text-[13px] text-text-muted ring-1 ring-white/[0.06] transition-[background-color,color,box-shadow] hover:bg-bg-elevated hover:text-text hover:ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/60 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            <ExternalLink size={ICON_SIZE.sm} strokeWidth={2} aria-hidden="true" />
            Chaîne YouTube
          </a>
        ) : null}
      </div>
    </header>
  );
}
