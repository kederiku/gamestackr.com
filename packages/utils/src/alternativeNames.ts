import type { components } from "@gamestackr/api-types";

/**
 * Helpers pour exploiter `GameDetail.alternative_names` (noms originaux,
 * traductions localisées, romanisations, alias communautaires, anciens titres,
 * autres variantes).
 *
 * Les types proviennent directement de l'OpenAPI généré
 * (`components["schemas"]["GameAlternativeName"]`) — plus de type local
 * dupliqué ni de cast `as unknown` côté consommateurs.
 */

/** Un nom alternatif tel qu'exposé par le serializer DRF. */
export type AlternativeName = components["schemas"]["GameAlternativeName"];

/** Enum des catégories de noms alternatifs (aligné sur `Kind.choices` Django). */
export type AlternativeNameKind = components["schemas"]["GameAlternativeNameKindEnum"];

/** Libellés FR pour l'UI. Aligné sur Kind.choices côté Django. */
export const KIND_LABELS: Record<AlternativeNameKind, string> = {
  ORIGINAL: "Nom original",
  LOCALIZED: "Localisation",
  ROMANIZATION: "Romanisation",
  ALIAS: "Alias",
  HISTORICAL: "Ancien titre",
  OTHER: "Nom alternatif",
};

/**
 * Retourne le nom original du jeu s'il diffère du nom principal.
 *
 * Cas typique : Game.name = "Le Vaillant Petit Page" et alternative_names
 * contient un kind=ORIGINAL avec name="The Plucky Squire" → on affiche le sub-
 * title "aka The Plucky Squire" sous le H1. Si name = "Hades" et qu'aucun
 * ORIGINAL n'est défini (ou si l'ORIGINAL est égal à name), on renvoie null
 * → le composant masque le sous-titre.
 */
export function getOriginalName(
  alternativeNames: readonly AlternativeName[] | undefined | null,
  currentName: string,
): AlternativeName | null {
  const original = alternativeNames?.find((alt) => alt.kind === "ORIGINAL");
  if (!original || original.name === currentName) return null;
  return original;
}

/**
 * Regroupe les noms alternatifs par catégorie sémantique pour la section
 * « Aussi connu sous » de la page détail.
 *
 * - `aliases` (ALIAS) : acronymes/abréviations communautaires courts → render
 *   en pills compactes inline (pattern « tag », gain de scroll vertical).
 * - `localizations` (ORIGINAL + LOCALIZED + ROMANIZATION) : titres dans
 *   d'autres langues → render en lignes pleines (long, contextuel) avec
 *   guillemets typographiques pour les titres étrangers.
 * - `historical` (HISTORICAL) : anciens titres → section dédiée pour bien
 *   séparer la temporalité.
 * - `others` (OTHER) : autres noms alternatifs.
 *
 * L'ordre interne préserve celui du serveur (Meta.ordering du modèle Django).
 */
export interface GroupedAlternativeNames {
  aliases: AlternativeName[];
  localizations: AlternativeName[];
  historical: AlternativeName[];
  others: AlternativeName[];
}

export function groupAlternativeNames(
  alternativeNames: readonly AlternativeName[] | undefined | null,
): GroupedAlternativeNames {
  const result: GroupedAlternativeNames = {
    aliases: [],
    localizations: [],
    historical: [],
    others: [],
  };
  if (!alternativeNames) return result;
  for (const alt of alternativeNames) {
    if (alt.kind === "ALIAS") result.aliases.push(alt);
    else if (alt.kind === "HISTORICAL") result.historical.push(alt);
    else if (alt.kind === "OTHER") result.others.push(alt);
    else result.localizations.push(alt); // ORIGINAL / LOCALIZED / ROMANIZATION
  }
  return result;
}

/** True si au moins une des 4 catégories contient quelque chose. Permet de
 * masquer toute la section « Aussi connu sous » d'un coup. */
export function hasAnyAlternativeName(grouped: GroupedAlternativeNames): boolean {
  return (
    grouped.aliases.length > 0 ||
    grouped.localizations.length > 0 ||
    grouped.historical.length > 0 ||
    grouped.others.length > 0
  );
}
