/**
 * Registre central des clés `localStorage` du web.
 *
 * WHY : les clés étaient inline et éparpillées sur 8+ fichiers, avec une clé
 *   définie d'un côté (`useContinueWatching`) puis re-référencée en dur ailleurs
 *   (`useWatchedVideos`, `profile.history`…). Risque de typo silencieuse (deux
 *   clés qui divergent → données invisibles). Ce module est la SEULE source de
 *   vérité : toute lecture/écriture localStorage passe par ces constantes.
 * CONVENTION : toutes les clés sont préfixées `gamestackr.` pour ne pas entrer
 *   en collision avec d'autres scripts du même domaine.
 *
 * Migration de clé : les clés `studio-games-*` étaient historiquement NON
 *   préfixées. Elles sont désormais préfixées `gamestackr.studio-games-*`. Seul
 *   impact : un utilisateur perd sa préférence d'affichage (grid/list) et l'état
 *   déplié/replié des décennies sur les fiches studio au premier chargement
 *   après déploiement — purement cosmétique (re-défaut), aucune donnée métier.
 */

/** Clés statiques (valeur fixe). */
export const STORAGE_KEYS = {
  /** File d'attente "Continue watching" du visiteur anonyme (épisodes ouverts). */
  continueWatching: "gamestackr.continue-watching",
  /** Favoris du visiteur anonyme (jeux + playlists « Ma file »). Migrés au login. */
  favorites: "gamestackr.favorites",
  /** Jeux vus récemment (row "Vous regardiez" du Browse). */
  recentlyViewed: "gamestackr.recently-viewed",
  /** Recherches récentes (état vide de la recherche globale). */
  recentSearches: "gamestackr.recent-searches",
  /**
   * Store Zustand persist des préférences d'affichage (`prefs/store.ts`) —
   * regroupe viewMode Browse/studio, densité Versions et accordion méta.
   * Format JSON `{ state, version }` (middleware persist).
   */
  displayPrefs: "gamestackr.display-prefs",
  /** LEGACY — préférence d'affichage du Browse (grid / list), valeur RAW.
   *  Absorbée par `displayPrefs` au premier chargement puis supprimée
   *  (cf. `migrateLegacyDisplayPrefs`). */
  browseViewMode: "gamestackr.browse.view-mode",
  /** LEGACY — densité de la section "Versions" d'une fiche jeu (cf. ci-dessus). */
  gameDetailVersionsDensity: "gamestackr.game-detail.versions-density",
  /** LEGACY — état déplié/replié de l'accordion méta mobile (cf. ci-dessus). */
  gameDetailMetaExpanded: "gamestackr.game-detail.meta-expanded",
  /** LEGACY — affichage des jeux d'une fiche studio (grid / list) (cf. ci-dessus). */
  studioGamesViewMode: "gamestackr.studio-games-view-mode",
  /**
   * Bandeau cookies fermé. ATTENTION : clé liée à la transparence cookies —
   * sa VALEUR ne doit pas changer (sinon le bandeau se ré-affiche à tous). Le
   * store Zustand (`consent/store.ts`) la référence via cette constante.
   */
  cookieNotice: "gamestackr.cookie-notice",
} as const;

/**
 * Clé dynamique : état déplié/replié des décennies d'une fiche studio,
 * scopé par slug + rôle (workflow différent par studio développé/édité).
 */
export const studioGamesDecadesKey = (slug: string, role: string): string =>
  `gamestackr.studio-games-decades-${slug}-${role.toLowerCase()}`;
