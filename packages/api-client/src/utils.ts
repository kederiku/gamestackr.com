/**
 * Type guard : assure qu'un objet du schéma OpenAPI a bien un slug.
 * Le slug est typé `string | undefined` car DRF le génère au save (read-only),
 * mais en lecture il est toujours présent.
 */
export function hasSlug<T extends { slug?: string }>(item: T): item is T & { slug: string } {
  return typeof item.slug === "string" && item.slug.length > 0;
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

/** Extrait `?page=N` d'une URL DRF de pagination. */
export function extractPageFromUrl(url: string | null | undefined): number | null {
  if (!url) return null;
  const match = url.match(/[?&]page=(\d+)/);
  return match?.[1] ? Number.parseInt(match[1], 10) : null;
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
