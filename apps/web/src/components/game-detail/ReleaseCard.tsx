import { countryFlagEmoji } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { RELEASE_STATUS_COLORS, RELEASE_STATUS_LABELS } from "@gamestackr/constants";
import { cn } from "@/lib/cn";
import type { LightboxCover } from "../CoverLightbox";

type GameRelease = components["schemas"]["GameReleaseNested"];
type Country = components["schemas"]["Country"];

const PLACEHOLDER_BG = "bg-gradient-to-br from-bg-elevated to-bg";

interface ReleaseCardProps {
  release: GameRelease;
  /** Nom du jeu — utilisé uniquement pour les labels d'accessibilité (la card
   *  affiche l'édition à la place, le nom du jeu étant déjà connu sur la fiche). */
  gameName: string;
  countriesByCode: Map<string, Country>;
  /** Click sur la cover ouvre le lightbox sur toutes les covers de la release
   *  (front + back + slipcase + disc, dans cet ordre). */
  onOpenLightbox: (covers: LightboxCover[], initialIndex: number) => void;
}

export function ReleaseCard({
  release,
  gameName,
  countriesByCode,
  onOpenLightbox,
}: ReleaseCardProps) {
  const front = release.covers?.find((c) => c.type === "COVER_FRONT");
  const others = release.covers?.filter((c) => c.type !== "COVER_FRONT") ?? [];
  const allCovers: LightboxCover[] = [
    ...(front ? [{ url: front.image as string, type: front.type ?? "", alt: front.alt_text }] : []),
    ...others.map((c) => ({ url: c.image as string, type: c.type ?? "", alt: c.alt_text })),
  ];

  // L'édition n'est affichée que si non-standard (vide = édition standard).
  const editionLabel = release.edition?.trim() || null;
  const year = release.release_date ? new Date(release.release_date).getFullYear() : null;

  return (
    <div className="rounded-card bg-bg-elevated/60 ring-1 ring-bg-divider/40">
      <div className="flex items-start gap-4 p-4">
        {/* Cover thumb : seul élément cliquable, ouvre le lightbox sur toutes
         * les covers de cette release (back/slipcase/disc accessibles via
         * navigation lightbox). */}
        <button
          type="button"
          onClick={() => allCovers.length > 0 && onOpenLightbox(allCovers, 0)}
          disabled={allCovers.length === 0}
          className={cn(
            "h-36 w-24 shrink-0 overflow-hidden rounded-md shadow-card transition-transform hover:scale-105 disabled:hover:scale-100",
            PLACEHOLDER_BG,
          )}
          aria-label={
            front?.image ? `Voir la jaquette de ${gameName} en grand` : "Aucune jaquette disponible"
          }
        >
          {front?.image ? (
            <img
              src={front.image}
              alt={front.alt_text ?? `Jaquette ${gameName}`}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : null}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate font-medium text-base text-text">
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

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-muted">
            <span>{year ?? "TBA"}</span>
            {!release.is_worldwide ? (
              <>
                <span aria-hidden="true" className="text-text-dim">
                  ·
                </span>
                <GeoBadge release={release} countriesByCode={countriesByCode} />
              </>
            ) : null}
          </div>

          {release.barcode ? (
            <div className="mt-2 font-mono text-text-dim text-xs tracking-wide">
              <span className="text-text-dim/70">EAN</span>{" "}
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
