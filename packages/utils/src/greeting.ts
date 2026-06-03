/**
 * Salutation selon l'heure locale — "Bonjour" / "Bon après-midi" / "Bonsoir" / "Bonne nuit".
 *
 * WHY : helper trivial pour personnaliser une page selon le moment de la
 *   journée.
 * EDGE : utilise l'heure locale du device (`new Date().getHours()`) — pas de
 *   TZ explicite, donc varie selon le fuseau de l'utilisateur.
 */
export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return "Bonne nuit";
  if (hour < 12) return "Bonjour";
  if (hour < 18) return "Bon après-midi";
  return "Bonsoir";
}
