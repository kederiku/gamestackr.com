/**
 * Déclarations TypeScript pour server/htmlCache.mjs.
 * Permet aux tests (src/tests/server/) d'importer ce module via @server/htmlCache.mjs
 * sans que TypeScript tente de transcompiler un fichier .mjs.
 *
 * Utilise des types génériques pour éviter une dépendance à @types/express
 * (non installé — express 5 ne fournit pas de bundled types).
 */

/** Regex détectant la présence d'un cookie de session (access_token ou refresh_token). */
export declare const SESSION_COOKIE_RE: RegExp;

/** Regex des paths sitemap proxiés (/sitemap.xml, /sitemap-genres-1.xml…). */
export declare const SITEMAP_PATH_RE: RegExp;

/** Taille maximale d'un corps mis en cache (1 Mo). */
export declare const HTML_CACHE_MAX_BYTES: number;

/** Prédicat : la requête est-elle un GET anonyme (sans cookie de session) ? */
export declare function isAnonGet(req: { method: string; headers: { cookie?: string } }): boolean;

export interface HtmlCacheMiddlewareOptions {
  /** false désactive totalement le cache (équivalent SSR_HTML_CACHE_DISABLED=1). */
  enabled?: boolean;
  /** Durée de vie d'une entrée en ms (défaut : 60 000). */
  ttlMs?: number;
  /** Nombre max d'entrées LRU (défaut : 300). */
  maxEntries?: number;
  /** Taille max par entrée en bytes (défaut : 1 Mo). */
  maxBytes?: number;
  /** Horloge injectable pour les tests (défaut : Date.now). */
  now?: () => number;
}

export declare function createHtmlCacheMiddleware(opts?: HtmlCacheMiddlewareOptions): {
  // biome-ignore lint/suspicious/noExplicitAny: req/res express non typés (pas de @types/express) — typage laissé au consommateur
  middleware: (req: any, res: any, next: () => void) => void;
  clearCache: () => void;
};

export interface SitemapHandlerOptions {
  /** Origine de l'API Django sans slash final. */
  apiOrigin?: string;
  /** Valeur du header X-Render-Token transmis à l'upstream. */
  renderBypassToken?: string;
  /** fetch injectable (pour les tests). */
  fetchFn?: (input: URL | RequestInfo, init?: RequestInit) => Promise<Response>;
}

export declare function createSitemapHandler(
  opts?: SitemapHandlerOptions,
  // biome-ignore lint/suspicious/noExplicitAny: req/res express non typés (pas de @types/express) — typage laissé au consommateur
): (req: any, res: any) => Promise<void>;
