// D2 — noms alternatifs (typés sur l'OpenAPI généré)
export {
  type AlternativeName,
  type AlternativeNameKind,
  type GroupedAlternativeNames,
  getOriginalName,
  groupAlternativeNames,
  hasAnyAlternativeName,
  KIND_LABELS,
} from "./alternativeNames";
// D1 — utilitaires purs (dates, durées, salutation, shuffle, couleurs)
export { colorFromString } from "./colors";
export { formatRelative } from "./dates";
export { formatDuration, formatDurationLong } from "./duration";
// D5 — libellés de catégorie / status des jeux
export {
  CATEGORY_EYEBROW_LABELS_FR,
  CATEGORY_LABELS,
  CATEGORY_LABELS_FR,
  gameCategoryLabel,
  gameParentLabel,
  STATUS_LABELS,
  STATUS_TEXT_CLASS,
} from "./gameLabels";
export { getGreeting } from "./greeting";
export { shuffle } from "./shuffle";
