/**
 * `Cache-Control` des routes SSR — exporté en tant que `headers` de route.
 *
 * WHY : React Router pose les `headers` de route AVANT de streamer le HTML —
 *   contrairement au micro-cache de `server.mjs` qui ne peut décider qu'après
 *   coup (headers déjà flushés). Le micro-cache in-process reste la 1ʳᵉ ligne
 *   (CPU de rendu) ; ces en-têtes pilotent le cache NAVIGATEUR + un éventuel cache
 *   AMONT (LiteSpeed o2switch / reverse-proxy), sans dépendre d'un CDN tiers.
 * HÉRITAGE : posé sur `_layout` (public) → hérité par toutes les routes enfants ;
 *   RR envoie les headers de la route la PLUS PROFONDE qui en exporte, donc
 *   `_protected` (perso) et les routes auth surchargent en privé.
 *   Les fiches qui lèvent une erreur doivent réexporter `publicCacheHeaders`.
 *   En navigation .data, seule la route de la fiche reçoit `errorHeaders`.
 *   En HTML, c'est le layout qui les reçoit via son ErrorBoundary.
 */

/**
 * Routes publiques/indexables. `max-age=0` : le navigateur revalide à chaque
 * navigation (contenu frais par utilisateur). `s-maxage=60` + `stale-while-
 * revalidate=300` : un cache PARTAGÉ absorbe les crawls (60 s de fraîcheur, puis
 * jusqu'à 5 min de service « stale » pendant la revalidation en arrière-plan).
 */
export function publicCacheHeaders({
  errorHeaders,
}: {
  errorHeaders?: Headers;
}): Record<string, string> {
  if (errorHeaders) return privateNoCacheHeaders();
  return { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300" };
}

/**
 * Routes perso / auth / transactionnelles (+ 404) : jamais de cache partagé. Le
 * `private` exclut aussi ces réponses du micro-cache in-process (cf. le prédicat
 * de `server.mjs`).
 */
export function privateNoCacheHeaders(): Record<string, string> {
  return { "Cache-Control": "private, no-cache" };
}
