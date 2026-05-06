import type { components } from "@gamestackr/api-types";
import {
  COVER_TYPE_LABELS,
  RELEASE_STATUS_COLORS,
  RELEASE_STATUS_LABELS,
} from "@gamestackr/constants";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { type LightboxCover } from "./CoverLightbox";

type GameRelease = components["schemas"]["GameReleaseNested"];
type Country = components["schemas"]["Country"];

const PLACEHOLDER_BG = "bg-gradient-to-br from-bg-elevated to-bg";

interface ReleaseCardProps {
  release: GameRelease;
  /** Nom du jeu — affiché en titre principal de la card. */
  gameName: string;
  countriesByCode: Map<string, Country>;
  /** Click sur n'importe quel cover ouvre le lightbox sur les covers de cette release. */
  onOpenLightbox: (covers: LightboxCover[], initialIndex: number) => void;
}

export function ReleaseCard({
  release,
  gameName,
  countriesByCode,
  onOpenLightbox,
}: ReleaseCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const front = release.covers?.find((c) => c.type === "COVER_FRONT");
  const others = release.covers?.filter((c) => c.type !== "COVER_FRONT") ?? [];
  const allCovers: LightboxCover[] = [
    ...(front ? [{ url: front.image as string, type: front.type ?? "", alt: front.alt_text }] : []),
    ...others.map((c) => ({ url: c.image as string, type: c.type ?? "", alt: c.alt_text })),
  ];

  // L'édition n'est affichée que si non-standard (vide = édition standard).
  const editionLabel = release.edition?.trim() || null;
  const year = release.release_date ? new Date(release.release_date).getFullYear() : null;
  const formattedDate = release.release_date
    ? new Date(release.release_date).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "Date inconnue";

  const handleCopyBarcode = async () => {
    if (!release.barcode) return;
    try {
      await navigator.clipboard.writeText(release.barcode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard API peut échouer (permissions, http) — silencieux
    }
  };

  return (
    <div className="overflow-hidden rounded-xl bg-bg-elevated transition-colors">
      {/* 2 zones cliquables distinctes (pas de button-in-button) :
       * - cover thumbnail = ouvre le lightbox
       * - reste de la ligne = toggle l'expansion */}
      <div className="flex items-stretch gap-3 p-3">
        <button
          type="button"
          onClick={() => allCovers.length > 0 && onOpenLightbox(allCovers, 0)}
          disabled={allCovers.length === 0}
          className={cn(
            "h-28 w-20 shrink-0 overflow-hidden rounded-md transition-transform hover:scale-105 disabled:hover:scale-100",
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

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex flex-1 items-center gap-2 text-left transition-opacity hover:opacity-80"
          aria-expanded={expanded}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate font-semibold text-text">{gameName}</span>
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

            {editionLabel ? (
              <div className="mt-0.5 truncate text-sm text-text-muted">{editionLabel}</div>
            ) : null}

            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-text-muted text-xs">
              <span>{year ?? "TBA"}</span>
              <span aria-hidden="true">·</span>
              <GeoBadge release={release} countriesByCode={countriesByCode} />
            </div>

            {release.barcode ? (
              <div className="mt-1 truncate font-mono text-text-dim text-xs">
                EAN {release.barcode}
              </div>
            ) : null}
          </div>

          <ChevronDown
            size={18}
            className={cn("shrink-0 text-text-dim transition-transform", expanded && "rotate-180")}
          />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {expanded ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="space-y-3 border-bg border-t px-3 pt-3 pb-3">
              {/* Toutes les covers (front + back + slipcase + disc) en grille */}
              {allCovers.length > 0 ? (
                <div>
                  <div className="mb-2 font-medium text-text-muted text-xs uppercase tracking-wider">
                    Jaquettes ({allCovers.length})
                  </div>
                  <div className="flex gap-2">
                    {allCovers.map((c, i) => (
                      <button
                        type="button"
                        key={c.url}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenLightbox(allCovers, i);
                        }}
                        className={cn(
                          "h-24 w-16 overflow-hidden rounded-md transition-transform hover:scale-105",
                          PLACEHOLDER_BG,
                        )}
                        aria-label={`${COVER_TYPE_LABELS[c.type] ?? c.type} (cliquer pour zoomer)`}
                      >
                        <img
                          src={c.url}
                          alt={c.alt ?? COVER_TYPE_LABELS[c.type] ?? ""}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Détails meta */}
              <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                <div>
                  <div className="text-text-muted text-xs uppercase tracking-wider">
                    Date de sortie
                  </div>
                  <div className="mt-0.5 text-text">{formattedDate}</div>
                </div>
                <div>
                  <div className="text-text-muted text-xs uppercase tracking-wider">Statut</div>
                  <div className="mt-0.5 text-text">
                    {RELEASE_STATUS_LABELS[release.status ?? "RELEASED"] ?? release.status}
                  </div>
                </div>
              </div>

              {release.barcode ? (
                <div>
                  <div className="text-text-muted text-xs uppercase tracking-wider">Code-barre</div>
                  <button
                    type="button"
                    onClick={handleCopyBarcode}
                    className="mt-0.5 inline-flex items-center gap-1.5 rounded bg-bg px-2 py-1 font-mono text-text text-xs transition-colors hover:bg-bg-hover"
                    aria-label="Copier le code-barre"
                  >
                    <span>{release.barcode}</span>
                    {copied ? (
                      <Check size={14} className="text-green-400" />
                    ) : (
                      <Copy size={14} className="text-text-dim" />
                    )}
                  </button>
                </div>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

interface GeoBadgeProps {
  release: GameRelease;
  countriesByCode: Map<string, Country>;
}

function GeoBadge({ release, countriesByCode }: GeoBadgeProps) {
  if (release.is_worldwide) {
    return (
      <span className="flex items-center gap-1" title="Sortie mondiale">
        <span role="img" aria-label="Mondial">
          🌍
        </span>
        <span>Mondial</span>
      </span>
    );
  }
  if (release.matching_group?.flag) {
    return (
      <span className="flex items-center gap-1" title={release.matching_group.name ?? undefined}>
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
  // Drapeaux pays individuels
  const codes = release.countries ?? [];
  return (
    <span
      className="flex flex-wrap items-center gap-0.5"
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
          <span key={code} className="text-text-dim">
            {code}
          </span>
        );
      })}
    </span>
  );
}
