/**
 * Palette de gradients pour les avatars creators.
 *
 * WHY : sert de fallback visuel pour les creators (avatar généré sans image
 *   uploadée) dans `CreatorRow` et `ContinueWatching`. Indexé par slug pour
 *   les creators historiquement présents (les 4 originaux gardent leur
 *   gradient signature) ; les autres tombent sur un tirage déterministe
 *   parmi `Object.values(CREATOR_GRADIENTS)`.
 *
 * NOTE : le helper générique `colorFromString` (hash FNV-1a → HSL) vit
 *   désormais dans `@gamestackr/utils` (partagé web/mobile). Ce fichier ne
 *   garde que la palette creators, spécifique au web.
 *
 * À TERME : quand l'endpoint `/v1/creators/` exposera une couleur signature
 *   par creator (champ `accent_gradient` à ajouter au Creator serializer),
 *   ce mapping local pourra être supprimé.
 */
export const CREATOR_GRADIENTS = {
  vykker: "linear-gradient(135deg, #ef4444, #f59e0b)",
  "loot-vault": "linear-gradient(135deg, #10b981, #3b82f6)",
  kael: "linear-gradient(135deg, #6366f1, #a855f7)",
  "pixel-academy": "linear-gradient(135deg, #ec4899, #8b5cf6)",
} as const;
