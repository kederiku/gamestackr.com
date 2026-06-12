import { pluralize } from "@gamestackr/utils";

/**
 * Helpers purs des meta-lines taxonomies — logique copiée du web
 * (FranchiseHubPage.formatYearRange + StudioHero.dateRange) pour garantir
 * les mêmes libellés des deux côtés.
 */

/** Formate "1987 → 2024" / "Depuis 1987" / "Jusqu'à 2024" / "1987" (si
 *  first === last) / null selon les valeurs présentes. */
export function formatYearRange(
  first: number | null | undefined,
  last: number | null | undefined,
): string | null {
  if (first == null && last == null) return null;
  if (first != null && last != null) {
    if (first === last) return String(first);
    return `${first} → ${last}`;
  }
  if (first != null) return `Depuis ${first}`;
  return last != null ? `Jusqu'à ${last}` : null;
}

interface FranchiseMetaSource {
  games_count?: number | null;
  first_release_year?: number | null;
  last_release_year?: number | null;
}

/** Meta-line du hub franchise : « X jeux · Y années d'histoire · 1987 → 2024 ».
 *  Skip gracieux des parts vides ; undefined si rien à dire (le hub retombe
 *  alors sur le compteur de jeux par défaut). */
export function buildFranchiseMetaLine(franchise: FranchiseMetaSource): string | undefined {
  const parts: string[] = [];
  const gamesCount = franchise.games_count ?? 0;
  if (gamesCount > 0) parts.push(`${gamesCount} ${pluralize(gamesCount, "jeu", "jeux")}`);

  const first = franchise.first_release_year ?? null;
  const last = franchise.last_release_year ?? null;
  // « années d'histoire » seulement si les 2 bornes existent et diffèrent
  // (single-year : rien à dire) — même règle que le web (yearsSpan).
  const yearsSpan = first != null && last != null && last > first ? last - first : null;
  if (yearsSpan) parts.push(`${yearsSpan} ${pluralize(yearsSpan, "année")} d'histoire`);

  const yearRange = formatYearRange(first, last);
  if (yearRange) parts.push(yearRange);

  return parts.length > 0 ? parts.join(" · ") : undefined;
}

interface StudioMetaSource {
  country?: { name: string } | null;
  founded_year?: number | null;
  closed_year?: number | null;
}

/** Meta-line du hub studio : « Japon · 1986 – 2021 » / « Japon · Depuis 1986 ».
 *  Le compteur de jeux vit dans le StudioStatBanner (pas dupliqué ici).
 *  undefined si aucune info (le hub retombe sur le compteur par défaut). */
export function buildStudioMetaLine(company: StudioMetaSource): string | undefined {
  const parts: string[] = [];
  if (company.country?.name) parts.push(company.country.name);

  const founded = company.founded_year ?? null;
  const closed = company.closed_year ?? null;
  // Même logique que StudioHero web : « 1986 – 2021 » si fermé, sinon « Depuis 1986 ».
  const dateRange =
    founded && closed ? `${founded} – ${closed}` : founded ? `Depuis ${founded}` : null;
  if (dateRange) parts.push(dateRange);

  return parts.length > 0 ? parts.join(" · ") : undefined;
}
