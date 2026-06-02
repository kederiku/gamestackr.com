/**
 * Hash FNV-1a 32-bit stable d'une chaîne — utilisé pour `colorFromString`.
 *
 * WHY : il faut un hash stable et rapide pour dériver une couleur déterministe
 *   d'un slug. FNV-1a est minuscule (10 lignes), pas crypto mais bien réparti
 *   sur 32 bits — parfait pour mapper string → hue (modulo 360).
 */
function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Génère une paire de couleurs HSL stables à partir d'un slug.
 *
 * WHY : utilisé par `PlaceholderImage` pour donner à chaque jeu sans cover
 *   un placeholder visuel unique mais déterministe (même slug → même couleur
 *   à chaque render, même après reload). Le shift de +30° sur la teinte
 *   secondaire crée un gradient subtil mais distinct du fond.
 * USAGE : `colorFromString("the-witcher-3")` → `{ from: "hsl(187, 65%, 25%)", to: "hsl(217, 55%, 45%)" }`.
 */
export function colorFromString(input: string): { from: string; to: string } {
  const hue = fnv1a(input) % 360;
  return {
    from: `hsl(${hue}, 65%, 25%)`,
    to: `hsl(${(hue + 30) % 360}, 55%, 45%)`,
  };
}

/**
 * Palette de gradients pour les avatars creators.
 *
 * WHY : sert de fallback visuel pour les creators (avatar généré sans image
 *   uploadée) dans `CreatorRow` et `ContinueWatching`. Indexé par slug pour
 *   les creators historiquement présents (les 4 originaux gardent leur
 *   gradient signature) ; les autres tombent sur un tirage déterministe
 *   parmi `Object.values(CREATOR_GRADIENTS)`.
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
