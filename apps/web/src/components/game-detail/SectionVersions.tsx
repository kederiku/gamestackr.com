import { useGroupedReleasesByPlatform } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { ChevronDown, LayoutGrid, Rows3 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useCountries } from "@/api/queries";
import { cn } from "@/lib/cn";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { CoverLightbox, type LightboxCover } from "../CoverLightbox";
import { ReleaseCard, type ReleaseDensity } from "./ReleaseCard";

type GameDetail = components["schemas"]["GameDetail"];
type GameReleaseNested = components["schemas"]["GameReleaseNested"];

interface SectionVersionsProps {
  game: GameDetail;
}

const DENSITY_STORAGE_KEY = STORAGE_KEYS.gameDetailVersionsDensity;
/** Nombre de plateformes ouvertes par défaut (les plus pertinentes vu
 * l'ordering serveur — souvent les plus récentes / plus jouées). */
const PLATFORMS_OPEN_BY_DEFAULT = 3;

/**
 * Section "Versions" de la fiche jeu — releases groupées par plateforme.
 *
 * WHY : 1 jeu peut avoir 30+ releases (FFVII, Skyrim). Groupage par
 *   plateforme + collapse au-delà des 3 premières + toggle densité
 *   "Détaillé/Compact" pour permettre un scan rapide. La classification
 *   détaillée vit dans `SectionDetails` (donnée éditoriale, pas par release).
 * STRUCTURE :
 *   - Toggle densité (visible si >= 5 releases)
 *   - Groupes par plateforme (`useGroupedReleasesByPlatform`)
 *   - Header collapsible : abbreviation + name + count + range années +
 *     chevron rotate
 *   - Liste de `ReleaseCard` + `CoverLightbox` partagé
 *   - État d'ouverture par défaut : 3 premières, persiste en hover
 * DEPS :
 *   - `useGroupedReleasesByPlatform` (api-client), `useCountries`
 *   - localStorage : densité préférée
 *   - Sous-composants : `ReleaseCard`, `CoverLightbox`, `DensityToggle`
 */
export function SectionVersions({ game }: SectionVersionsProps) {
  const releases = game.releases ?? [];
  const groupedByPlatform = useGroupedReleasesByPlatform(releases);
  const { data: allCountries } = useCountries();
  const countriesByCode = useMemo(
    () => new Map((allCountries ?? []).map((c) => [c.code, c])),
    [allCountries],
  );

  const [density, setDensity] = useState<ReleaseDensity>(() => {
    if (typeof window === "undefined") return "comfortable";
    const stored = window.localStorage.getItem(DENSITY_STORAGE_KEY);
    return stored === "compact" ? "compact" : "comfortable";
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(DENSITY_STORAGE_KEY, density);
  }, [density]);

  // État d'ouverture par plateforme. Les 3 premières sont ouvertes par
  // défaut (re-calculé quand la liste de plateformes change — utile si le
  // composant remonte avec un autre jeu).
  const initialExpanded = useMemo(() => {
    const set = new Set<number>();
    for (let i = 0; i < Math.min(PLATFORMS_OPEN_BY_DEFAULT, groupedByPlatform.length); i++) {
      const platformId = groupedByPlatform[i]?.platform.id;
      if (platformId != null) set.add(platformId);
    }
    return set;
  }, [groupedByPlatform]);

  const [expandedPlatforms, setExpandedPlatforms] = useState<Set<number>>(initialExpanded);

  // Synchronise expandedPlatforms si le jeu change (ex: navigation entre fiches).
  useEffect(() => {
    setExpandedPlatforms(initialExpanded);
  }, [initialExpanded]);

  const togglePlatform = (id: number) => {
    setExpandedPlatforms((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxCovers, setLightboxCovers] = useState<LightboxCover[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const handleOpenLightbox = (covers: LightboxCover[], initialIndex: number) => {
    setLightboxCovers(covers);
    setLightboxIndex(initialIndex);
    setLightboxOpen(true);
  };

  if (releases.length === 0) {
    return <p className="text-sm text-text-muted">Aucune version référencée pour ce jeu.</p>;
  }

  return (
    <div>
      {/* Toggle densité — visible uniquement s'il y a >= 5 releases (sinon
       *  la valeur du switch ne se justifie pas, on garde "détaillé"). */}
      {releases.length >= 5 ? (
        <div className="mb-3 flex items-center justify-end gap-1">
          <DensityToggle current={density} value="comfortable" onChange={setDensity}>
            <LayoutGrid size={14} strokeWidth={2} aria-hidden="true" />
            Détaillé
          </DensityToggle>
          <DensityToggle current={density} value="compact" onChange={setDensity}>
            <Rows3 size={14} strokeWidth={2} aria-hidden="true" />
            Compact
          </DensityToggle>
        </div>
      ) : null}

      <div className="space-y-4">
        {groupedByPlatform.map((group) => {
          const isOpen = expandedPlatforms.has(group.platform.id);
          const yearRange = computeYearRange(group.items);
          const editionsLabel = `${group.items.length} ${group.items.length > 1 ? "éditions" : "édition"}`;

          return (
            <div key={group.platform.id}>
              <button
                type="button"
                onClick={() => togglePlatform(group.platform.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-2 rounded-button px-1 py-1.5 text-left transition-colors hover:bg-bg-elevated/40"
              >
                <span className="rounded bg-bg-elevated px-1.5 py-0.5 font-medium text-text text-xs">
                  {group.platform.abbreviation || group.platform.name}
                </span>
                <span className="text-text-muted text-xs">{group.platform.name}</span>
                <span className="text-text-dim text-xs tabular-nums">
                  · {editionsLabel}
                  {yearRange ? ` · ${yearRange}` : ""}
                </span>
                <ChevronDown
                  size={16}
                  strokeWidth={2}
                  aria-hidden="true"
                  className={cn(
                    "ml-auto text-text-dim transition-transform duration-200",
                    isOpen ? "rotate-180" : "",
                  )}
                />
              </button>

              {isOpen ? (
                <div className={cn("mt-2", density === "compact" ? "space-y-1.5" : "space-y-2")}>
                  {group.items.map((release) => (
                    <ReleaseCard
                      key={release.id}
                      release={release}
                      gameName={game.name}
                      countriesByCode={countriesByCode}
                      onOpenLightbox={handleOpenLightbox}
                      density={density}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <CoverLightbox
        open={lightboxOpen}
        covers={lightboxCovers}
        initialIndex={lightboxIndex}
        onClose={() => setLightboxOpen(false)}
      />
    </div>
  );
}

interface DensityToggleProps {
  current: ReleaseDensity;
  value: ReleaseDensity;
  onChange: (v: ReleaseDensity) => void;
  children: React.ReactNode;
}

function DensityToggle({ current, value, onChange, children }: DensityToggleProps) {
  const active = current === value;
  return (
    <button
      type="button"
      onClick={() => onChange(value)}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1 rounded-button px-2.5 py-1 font-medium text-xs transition-colors",
        active
          ? "bg-bg-chip text-text"
          : "text-text-dim hover:bg-bg-elevated/60 hover:text-text-muted",
      )}
    >
      {children}
    </button>
  );
}

function computeYearRange(items: readonly GameReleaseNested[]): string | null {
  const years = items
    .map((r) => (r.release_date ? new Date(r.release_date).getFullYear() : null))
    .filter((y): y is number => y !== null && !Number.isNaN(y));
  if (years.length === 0) return null;
  const min = Math.min(...years);
  const max = Math.max(...years);
  return min === max ? String(min) : `${min} → ${max}`;
}
