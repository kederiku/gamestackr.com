/**
 * Mélange Fisher-Yates immutable — retourne une nouvelle copie shufflée.
 *
 * WHY : algorithme correct (vs `arr.sort(() => Math.random() - 0.5)` qui
 *   est biaisé et dépend de la stabilité de tri du moteur JS). Immutable
 *   pour rester safe avec React state.
 * USAGE : `home/store.ts` pour diversifier les rows, `SurpriseMeButton`
 *   (indirectement via `Math.random`).
 */
export function shuffle<T>(array: readonly T[]): T[] {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}
