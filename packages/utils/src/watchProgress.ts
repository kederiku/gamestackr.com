/** Progression normalisée d'une session de visionnage (cf. `computeWatchProgress`). */
export interface WatchProgress {
  /** Progression clampée entre 0 et la durée totale (secondes). */
  safeProgress: number;
  /** Ratio 0..1 (0 si durée nulle ou inconnue). */
  progressRatio: number;
  /** Temps restant en secondes (jamais négatif). */
  remainingSeconds: number;
  /** Pourcentage entier arrondi (0..100) — pour la barre + le label. */
  percent: number;
}

/**
 * Normalise la progression d'une vidéo pour l'affichage des cards de reprise.
 *
 * WHY : calcul UNIQUE web + mobile — `ContinueWatching` (home web),
 *   `HistoryRow` (/profile/history web) et l'écran `/history` mobile. Le
 *   clamp évite les artefacts visuels quand le player YouTube dépasse
 *   légèrement la durée annoncée (barre > 100 %) ou renvoie une progression
 *   négative.
 */
export function computeWatchProgress(
  progressSeconds: number,
  durationSeconds: number,
): WatchProgress {
  const safeProgress = Math.min(Math.max(progressSeconds, 0), durationSeconds);
  const progressRatio = durationSeconds > 0 ? safeProgress / durationSeconds : 0;
  const remainingSeconds = Math.max(durationSeconds - safeProgress, 0);
  const percent = Math.round(progressRatio * 100);
  return { safeProgress, progressRatio, remainingSeconds, percent };
}
