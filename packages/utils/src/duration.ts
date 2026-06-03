/**
 * Formate une durée en secondes en chaîne courte — "47s", "12m 34s", "1h 23m".
 *
 * WHY : utilisé pour les durées individuelles de vidéos YouTube. Sépare h/m/s
 *   visuellement (espace), drop les unités à 0 (ex: `1h 0m` → `1h`, pas
 *   `1h 0m`). Format proche YouTube native pour rester familier.
 * EDGE : `<= 0` → "0s" (jamais d'affichage négatif).
 */
export function formatDuration(totalSeconds: number): string {
  if (totalSeconds <= 0) return "0s";

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  if (minutes > 0) {
    return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }
  return `${seconds}s`;
}

/**
 * Formate une durée cumulée — "1h 30min", "45 min" (sans secondes).
 *
 * WHY : utilisé pour les totaux de playlist (somme de plusieurs vidéos).
 *   Les secondes n'ont pas de sens quand on additionne 10+ vidéos — on
 *   reste sur la précision minute. Minimum 1 min pour éviter "0 min" sur
 *   une vidéo de moins de 60 secondes.
 */
export function formatDurationLong(totalSeconds: number): string {
  if (totalSeconds <= 0) return "0 min";

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}min` : `${hours}h`;
  }
  return `${Math.max(minutes, 1)} min`;
}
