import { ApiError } from "@gamestackr/api-client";
import { API_URL } from "@/api/origin";

// Cache serveur des réponses API (en SSR uniquement) : le serveur Node est
// long-vécu, donc cette Map persiste entre requêtes. Un crawler qui parcourt
// tout le catalogue ne refrappe pas l'API à chaque page → chaque chemin est
// fetché au plus 1×/TTL. Borne la charge sur l'API (en complément du token
// d'exemption ci-dessous + des `Cache-Control` des routes). Côté client, pas de
// cache (requête unique par navigation).
const SSR_CACHE_TTL_MS = 5 * 60 * 1000;
const ssrCache = new Map<string, { data: unknown; expiry: number }>();

// Purge périodique des entrées expirées. Le TTL n'évince qu'à la LECTURE d'une
// clé : une URL fetchée une fois puis jamais re-sollicitée resterait en mémoire
// indéfiniment. Sur un serveur SSR long-vécu (crawl complet du catalogue → des
// milliers de clés), on balaie donc les entrées périmées toutes les ~5 min. En
// SSR uniquement ; `unref()` pour que ce timer ne maintienne pas le process en vie.
if (import.meta.env.SSR && typeof setInterval !== "undefined") {
  const purge = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of ssrCache) {
      if (entry.expiry <= now) ssrCache.delete(key);
    }
  }, SSR_CACHE_TTL_MS);
  (purge as { unref?: () => void }).unref?.();
}

/** Transport des données publiques des loaders. Le serveur lit le jeton
 * côté Node uniquement. Aucun cookie utilisateur ne participe au cache. */
export async function ssrFetch<T>(path: string): Promise<T> {
  const onServer = import.meta.env.SSR;
  if (onServer) {
    const hit = ssrCache.get(path);
    if (hit && hit.expiry > Date.now()) return hit.data as T;
  }

  const headers: Record<string, string> = { Accept: "application/json" };
  if (onServer && typeof process !== "undefined" && process.env.RENDER_BYPASS_TOKEN) {
    headers["X-Render-Token"] = process.env.RENDER_BYPASS_TOKEN;
  }

  // Le proxy /v1 de Vite ne résout les chemins relatifs que dans le navigateur.
  const origin = API_URL || (onServer && import.meta.env.DEV ? "http://localhost:8000" : "");
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${origin}${path}`, { headers });
    if (res.status === 429 && onServer && attempt < 3) {
      const retryAfter = Number(res.headers.get("retry-after"));
      const waitMs =
        (Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 2 ** attempt) * 1000;
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }
    if (!res.ok) throw new ApiError(`HTTP ${res.status} pour ${path}`, res.status, null);
    const data = (await res.json()) as T;
    if (onServer) ssrCache.set(path, { data, expiry: Date.now() + SSR_CACHE_TTL_MS });
    return data;
  }
}
