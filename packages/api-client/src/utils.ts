import { useCallback, useState } from "react";

/**
 * Type guard : assure qu'un objet du schéma OpenAPI a bien un slug.
 * Le slug est typé `string | undefined` car DRF le génère au save (read-only),
 * mais en lecture il est toujours présent.
 */
export function hasSlug<T extends { slug?: string }>(item: T): item is T & { slug: string } {
  return typeof item.slug === "string" && item.slug.length > 0;
}

/** State + handlers pour un set d'onglets. Mêmes sémantiques web et mobile :
 * `active` est l'identifiant courant, `select(id)` change d'onglet,
 * `isActive(id)` est un helper pour les classes/styles conditionnels.
 *
 * Le caller doit passer une liste non vide ; `initial` peut être omis et on
 * démarre alors sur le premier onglet. Volontairement minimal : pas de
 * gestion d'historique URL, pas d'animation — c'est un wrapper sur
 * `useState` pour aligner les deux apps. */
export function useTabs<T extends string>(tabs: readonly [T, ...T[]], initial?: T) {
  const [active, setActive] = useState<T>(initial ?? tabs[0]);
  const isActive = useCallback((id: T) => id === active, [active]);
  const select = useCallback((id: T) => setActive(id), []);
  return { active, select, isActive, tabs };
}

/**
 * Renvoie le slug ou throw — utile dans des contextes où l'absence de slug
 * indiquerait un bug serveur (ex: navigation `router.push("/games/" + slug)`).
 */
export function requireSlug<T extends { slug?: string }>(item: T): string {
  if (!hasSlug(item)) {
    throw new Error("Item without slug — backend invariant violated");
  }
  return item.slug;
}

/** Convertit un code ISO 3166-1 alpha-2 (ex: "CA", "FR") en emoji drapeau
 * Unicode (ex: "🇨🇦", "🇫🇷") via les Regional Indicator Symbols.
 *
 * Utile comme fallback quand un `Country.flag` (ImageField) n'est pas
 * uploadé en BDD : l'emoji s'affiche correctement sur tous les OS modernes
 * (iOS, macOS, Android récents). Sur Windows desktop l'emoji n'est pas
 * coloré mais reste lisible (lettres "CA" en regional indicator). */
export function countryFlagEmoji(code: string): string {
  if (code.length !== 2) return code;
  const upper = code.toUpperCase();
  return String.fromCodePoint(127397 + upper.charCodeAt(0), 127397 + upper.charCodeAt(1));
}

/** Convertit une URL absolue DRF en chemin relatif (pour rester sur le proxy/origin courant). */
export function extractRelativePath(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname + u.search;
  } catch {
    return url;
  }
}

interface PaginatedShape<T> {
  results: T[];
  next: string | null;
}

type Fetcher = <R>(path: string) => Promise<R>;

/**
 * Walk DRF pagination en suivant `next` jusqu'au bout et concatène les `results`.
 * Utilisé pour les taxonomies (genres, franchises, tags) qu'on consomme en intégralité côté client.
 */
/** Plafond de pages suivies — garde-fou anti boucle infinie si l'API renvoie
 *  un `next` qui ne progresse jamais (réponse malformée). 100 pages couvrent
 *  largement les taxonomies réelles. */
const MAX_PAGES = 100;

export async function fetchAllPages<T>(fetcher: Fetcher, initialPath: string): Promise<T[]> {
  const all: T[] = [];
  let url: string | null = initialPath;
  const seen = new Set<string>();
  let pages = 0;
  while (url && pages < MAX_PAGES) {
    // Détection de non-progression : un `next` identique à une URL déjà
    // visitée signale une pagination cassée → on stoppe proprement.
    if (seen.has(url)) break;
    seen.add(url);
    const page: PaginatedShape<T> = await fetcher<PaginatedShape<T>>(url);
    all.push(...page.results);
    url = page.next ? extractRelativePath(page.next) : null;
    pages += 1;
  }
  return all;
}
