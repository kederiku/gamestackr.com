import { countryFlagEmoji } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { RELEASE_STATUS_COLORS, RELEASE_STATUS_LABELS } from "@gamestackr/utils";
import { ImageOff } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { LightboxCover } from "../CoverLightbox";

type GameRelease = components["schemas"]["GameReleaseNested"];
type Country = components["schemas"]["Country"];

export type ReleaseDensity = "comfortable" | "compact";

interface ReleaseCardProps {
  release: GameRelease;
  /** Nom du jeu — utilisé uniquement pour les labels d'accessibilité (la card
   *  affiche l'édition à la place, le nom du jeu étant déjà connu sur la fiche). */
  gameName: string;
  countriesByCode: Map<string, Country>;
  /** Click sur la cover ouvre le lightbox sur toutes les covers de la release
   *  (front + back + slipcase + disc, dans cet ordre). */
  onOpenLightbox: (covers: LightboxCover[], initialIndex: number) => void;
  /** Densité d'affichage. "comfortable" (défaut) : cover 96×144 + EAN visible.
   *  "compact" : cover 48×64, layout horizontal serré, EAN caché — utile sur
   *  les jeux avec 20+ releases (lecture en scan rapide). */
  density?: ReleaseDensity;
}

/**
 * Carte release individuelle dans `SectionVersions` — jaquette + meta.
 *
 * WHY : 1 release = 1 édition du jeu sur une plateforme (édition standard,
 *   GOTY, collector, etc.). Card avec cover thumb cliquable (ouvre lightbox
 *   sur toutes les covers de la release), édition (si non-standard),
 *   statut, année, drapeau pays. Densité paramétrable pour les jeux à
 *   beaucoup de releases (Skyrim, FFVII).
 * STRUCTURE :
 *   - Bouton cover thumb (front en priorité, ouvre `CoverLightbox`)
 *   - Bloc texte : édition + status badge + meta-line (year + GeoBadge)
 *   - EAN visible en mode "comfortable" uniquement
 *   - Sous-composant `GeoBadge` : matching_group (NTSC-J / PAL) ou drapeaux
 *     individuels (img Country.flag ou fallback emoji Unicode)
 * DEPS :
 *   - Props : `release`, `gameName`, `countriesByCode`, `onOpenLightbox`,
 *     `density`
 *   - `RELEASE_STATUS_*` (@gamestackr/utils), `countryFlagEmoji`
 *   - `CoverLightbox` type `LightboxCover`
 */
export function ReleaseCard({
  release,
  gameName,
  countriesByCode,
  onOpenLightbox,
  density = "comfortable",
}: ReleaseCardProps) {
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const allCovers: LightboxCover[] = (release.covers ?? []).flatMap((cover) =>
    cover.image && !unavailable.includes(cover.image)
      ? [{ url: cover.image, type: cover.type ?? "", alt: cover.alt_text }]
      : [],
  );
  allCovers.sort((a, b) => Number(b.type === "COVER_FRONT") - Number(a.type === "COVER_FRONT"));
  const preview = allCovers[0];

  // L'édition n'est affichée que si non-standard (vide = édition standard).
  const editionLabel = release.edition?.trim() || null;
  const year = release.release_date ? new Date(release.release_date).getFullYear() : null;
  const isCompact = density === "compact";

  return (
    <div className="rounded-card border border-bg-divider bg-bg-elevated">
      <div
        className={cn(
          "flex gap-3",
          isCompact ? "items-center p-2" : "items-start p-3 sm:gap-4 sm:p-4",
        )}
      >
        {/* Cover thumb : seul élément cliquable, ouvre le lightbox sur toutes
         * les covers de cette release (back/slipcase/disc accessibles via
         * navigation lightbox). */}
        <button
          type="button"
          onClick={() => allCovers.length > 0 && onOpenLightbox(allCovers, 0)}
          disabled={allCovers.length === 0}
          className={cn(
            "grid shrink-0 place-items-center overflow-hidden rounded-md bg-bg-chip text-text-dim enabled:hover:ring-2 enabled:hover:ring-accent",
            isCompact ? "h-16 w-12" : "h-24 w-16 sm:h-36 sm:w-24",
          )}
          aria-label={
            preview ? `Voir la jaquette de ${gameName} en grand` : "Aucune jaquette disponible"
          }
        >
          {preview ? (
            <img
              src={preview.url}
              onError={() => setUnavailable((previous) => [...previous, preview.url])}
              alt={preview.alt ?? `Jaquette ${gameName}`}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <ImageOff size={20} aria-hidden />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "wrap-anywhere font-medium text-text",
                isCompact ? "text-sm" : "text-base",
              )}
            >
              {editionLabel ?? "Édition standard"}
            </span>
            {release.status && release.status !== "RELEASED" ? (
              <span
                className={cn(
                  "shrink-0 rounded px-1.5 py-0.5 text-xs",
                  RELEASE_STATUS_COLORS[release.status] ?? "bg-bg text-text-dim",
                )}
              >
                {RELEASE_STATUS_LABELS[release.status] ?? release.status}
              </span>
            ) : null}
          </div>

          <div
            className={cn(
              "flex flex-wrap items-center gap-x-2 gap-y-1 text-text-muted",
              isCompact ? "mt-0.5 text-xs" : "mt-2 text-sm",
            )}
          >
            <span className="tabular-nums">{year ?? "TBA"}</span>
            {!release.is_worldwide ? (
              <>
                <span aria-hidden="true" className="text-text-dim">
                  ·
                </span>
                <GeoBadge release={release} countriesByCode={countriesByCode} />
              </>
            ) : null}
          </div>

          {!isCompact && release.barcode ? (
            <div className="mt-2 font-mono text-text-dim text-xs tracking-wide">
              <span className="text-text-dim">EAN</span>{" "}
              <span className="text-text-dim">{release.barcode}</span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

interface GeoBadgeProps {
  release: GameRelease;
  countriesByCode: Map<string, Country>;
}

function GeoBadge({ release, countriesByCode }: GeoBadgeProps) {
  // Worldwide : pas d'affichage — implicite, le caller filtre déjà sur
  // !release.is_worldwide avant de rendre.
  if (release.is_worldwide) return null;

  if (release.matching_group?.flag) {
    return (
      <span
        className="inline-flex items-center gap-1.5"
        title={release.matching_group.name ?? undefined}
      >
        <img
          src={release.matching_group.flag}
          alt={release.matching_group.name ?? ""}
          className="h-3 w-4 rounded-sm"
          loading="lazy"
        />
        <span>{release.matching_group.name}</span>
      </span>
    );
  }

  // Drapeaux pays individuels. Si l'image Country.flag n'est pas uploadée,
  // fallback sur l'emoji Unicode (regional indicator) → toujours visuel,
  // jamais de texte brut.
  const codes = release.countries ?? [];
  return (
    <span
      className="inline-flex flex-wrap items-center gap-1"
      title={codes.map((code) => countriesByCode.get(code)?.name ?? code).join(", ")}
    >
      {codes.map((code) => {
        const country = countriesByCode.get(code);
        return country?.flag ? (
          <img
            key={code}
            src={country.flag}
            alt={country.name}
            className="h-3 w-4 rounded-sm"
            loading="lazy"
          />
        ) : (
          <span
            key={code}
            role="img"
            aria-label={country?.name ?? code}
            className="text-base leading-none"
          >
            {countryFlagEmoji(code)}
          </span>
        );
      })}
    </span>
  );
}
