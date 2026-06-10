/**
 * Accord pluriel FR minimal — remplace les ternaires manuels
 * `` `jeu${n > 1 ? "x" : ""}` `` éparpillés dans les composants.
 *
 * WHY : centraliser la règle d'accord (en français, 0 et 1 restent au
 *   singulier) et le pluriel par défaut en `singular + "s"`, avec un
 *   3e argument pour les pluriels irréguliers ("jeu" → "jeux").
 * USAGE :
 *   - `pluralize(3, "filtre")` → `"filtres"`
 *   - `pluralize(1, "filtre")` → `"filtre"`
 *   - `pluralize(2, "jeu", "jeux")` → `"jeux"`
 * EDGE : `count` ≤ 1 (0, 1, négatif) → singulier, conforme à la règle FR.
 */
export function pluralize(count: number, singular: string, plural?: string): string {
  return count > 1 ? (plural ?? `${singular}s`) : singular;
}
