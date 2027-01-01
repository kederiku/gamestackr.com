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
// D1 — utilitaires purs (durées, salutation, shuffle, couleurs, pluriel)
export { colorFromString } from "./colors";
export { formatDuration, formatDurationLong } from "./duration";
// Libellés des liens externes de jeu, typés sur l'OpenAPI généré
export { EXTERNAL_LINK_LABELS, type ExternalLinkKind } from "./externalLinks";
// D6 — libellés des signalements (feedback), typés sur l'OpenAPI généré
export {
  REPORT_CATEGORIES_BY_TARGET,
  REPORT_CATEGORY_LABELS,
  REPORT_TARGET_TITLES,
  type ReportCategory,
  type ReportTargetKind,
} from "./feedbackLabels";
// D5 — libellés de catégorie / status des jeux
export {
  CATEGORY_EYEBROW_LABELS_FR,
  CATEGORY_LABELS,
  CATEGORY_LABELS_FR,
  gameCategoryLabel,
  gameParentLabel,
  RELEASE_STATUS_COLORS,
  RELEASE_STATUS_LABELS,
  STATUS_TEXT_CLASS,
} from "./gameLabels";
export { getGreeting } from "./greeting";
export { generateHomeRows, type HomeRow, type HomeSources, MIN_GAMES_PER_ROW } from "./homeRows";
// Indicateur de force du mot de passe (auth)
export {
  PASSWORD_STRENGTH_LABELS,
  type PasswordStrength,
  passwordScore,
  passwordStrength,
} from "./passwordStrength";
export { pluralize } from "./pluralize";
// Parsing des erreurs d'inscription (anti-énumération e-mail, partagé web/mobile)
export { parseRegisterErrors, type RegisterFieldErrors } from "./registerErrors";
export { shuffle } from "./shuffle";
// Progression de visionnage (cards de reprise / historique)
export { computeWatchProgress, type WatchProgress } from "./watchProgress";
