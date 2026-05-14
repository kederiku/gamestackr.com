/**
 * Helpers pour exploiter `Game.alternative_names` (noms originaux, traductions
 * localisées, romanisations, alias communautaires, anciens titres). Mirror
 * du fichier `apps/web/src/lib/alternative-names.ts` — duplication assumée
 * tant que les types ne sont pas dans un package partagé.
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
  | "HISTORICAL";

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
