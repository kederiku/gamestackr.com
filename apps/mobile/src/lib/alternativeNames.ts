/**
 * Helpers pour exploiter `Game.alternative_names` (noms originaux, traductions
 * localisées, romanisations, alias communautaires, anciens titres, autres
 * variantes). Mirror du fichier `apps/web/src/lib/alternative-names.ts` —
 * duplication assumée tant que les types ne sont pas dans un package partagé.
 *
 * Le type local `AlternativeName` reflète le serializer DRF
 * `GameAlternativeNameSerializer` (cf. apps/api/apps/catalogs/serializers.py).
 * Une fois api-types régénéré via `make gen-types`, on peut importer
 * `components["schemas"]["GameAlternativeName"]` à la place.
 */

export type AlternativeNameKind =
  | "ORIGINAL"
  | "LOCALIZED"
  | "ROMANIZATION"
  | "ALIAS"
  | "HISTORICAL"
  | "OTHER";

export interface AlternativeName {
  name: string;
  kind: AlternativeNameKind;
  language: string;
  comment: string;
}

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
 * contient un kind=ORIGINAL avec name="The Plucky Squire" → on affiche le
 * sub-title "aka The Plucky Squire" sous le H1. Si name = "Hades" et qu'aucun
 * ORIGINAL n'est défini (ou si l'ORIGINAL est égal à name), on renvoie null
 * → le composant masque le sous-titre.
 */
export function getOriginalName(
  alternativeNames: AlternativeName[] | undefined | null,
  currentName: string,
): AlternativeName | null {
  const original = alternativeNames?.find((alt) => alt.kind === "ORIGINAL");
  if (!original || original.name === currentName) return null;
  return original;
}

/**
 * Regroupe les noms alternatifs par catégorie sémantique pour la section
 * « Aussi connu sous » du tab détail mobile (mirror du helper web).
 *
 * - `aliases` (ALIAS) : acronymes courts → pills compactes inline
 * - `localizations` (ORIGINAL + LOCALIZED + ROMANIZATION) : titres dans
 *   d'autres langues → lignes pleines avec guillemets typographiques
 * - `historical` (HISTORICAL) : anciens titres → section dédiée
 * - `others` (OTHER) : autres noms alternatifs (édition spéciale renommée,
 *   sous-titre marketing régional, nom commercial vs nom de code, etc.)
 */
export interface GroupedAlternativeNames {
  aliases: AlternativeName[];
  localizations: AlternativeName[];
  historical: AlternativeName[];
  others: AlternativeName[];
}

export function groupAlternativeNames(
  alternativeNames: AlternativeName[] | undefined | null,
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

/** True si au moins une des 4 catégories est non vide. Permet de masquer
 * toute la section « Aussi connu sous » d'un coup. */
export function hasAnyAlternativeName(grouped: GroupedAlternativeNames): boolean {
  return (
    grouped.aliases.length > 0 ||
    grouped.localizations.length > 0 ||
    grouped.historical.length > 0 ||
    grouped.others.length > 0
  );
}
