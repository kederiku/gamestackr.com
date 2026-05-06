import type { components } from "@gamestackr/api-types";
import { useMemo } from "react";

type GameRelease = components["schemas"]["GameReleaseNested"];
type Platform = components["schemas"]["PlatformMini"];

export interface PlatformReleaseGroup {
  platform: Platform;
  items: GameRelease[];
}

/** Groupe une liste de releases par plateforme, triées alphabétiquement par
 * nom de plateforme. Mémoïse pour éviter le recalcul à chaque render.
 *
 * Utilisé par les ReleasesSheet web et mobile pour la vue détaillée.
 */
export function useGroupedReleasesByPlatform(
  releases: readonly GameRelease[],
): PlatformReleaseGroup[] {
  return useMemo(() => {
    const map = new Map<number, PlatformReleaseGroup>();
    for (const r of releases) {
      const existing = map.get(r.platform.id);
      if (existing) {
        existing.items.push(r);
      } else {
        map.set(r.platform.id, { platform: r.platform, items: [r] });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.platform.name.localeCompare(b.platform.name));
  }, [releases]);
}

/** Résume une liste de releases en stats utiles pour la "compact summary"
 * affichée sur la fiche game (chip de plateformes, nombre d'éditions, etc.).
 *
 * Mémoïsé pour éviter le recalcul à chaque render des fiches detail.
 */
export interface GameReleaseSummary {
  /** Plateformes uniques triées par nom. */
  platforms: Platform[];
  /** Abréviations des plateformes (PS5, PC, Switch...) pour les chips. */
  platformAbbreviations: string[];
  /** Nombre de releases mondiales (is_worldwide=true). */
  worldwideCount: number;
  /** Nombre de releases régionales (countries non vide). */
  regionalCount: number;
  /** Année de la première release (toutes plateformes confondues). */
  earliestYear: number | null;
}

export function useGameReleaseSummary(releases: readonly GameRelease[]): GameReleaseSummary {
  return useMemo(() => {
    const platforms = Array.from(
      new Map(releases.map((r) => [r.platform.id, r.platform])).values(),
    ).sort((a, b) => a.name.localeCompare(b.name));

    const platformAbbreviations = platforms.map((p) => p.abbreviation || p.name);

    const worldwideCount = releases.filter((r) => r.is_worldwide).length;
    const regionalCount = releases.length - worldwideCount;

    const years = releases
      .map((r) => (r.release_date ? new Date(r.release_date).getFullYear() : null))
      .filter((y): y is number => y !== null)
      .sort((a, b) => a - b);
    const earliestYear = years[0] ?? null;

    return {
      platforms,
      platformAbbreviations,
      worldwideCount,
      regionalCount,
      earliestYear,
    };
  }, [releases]);
}
