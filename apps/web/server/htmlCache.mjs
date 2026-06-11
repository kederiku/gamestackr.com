/**
 * Micro-cache HTML in-process + proxy sitemap — logique extraite de server.mjs
 * pour être testable indépendamment.
 *
 * WHY : server.mjs appelle app.listen() à l'import (contrainte Passenger), ce
 *   qui rend le fichier non-importable dans les tests sans effets de bord.
 *   Ce module exporte les usines de middleware SANS démarrer le serveur.
 *
 * SÛRETÉ (ne JAMAIS servir de contenu personnalisé depuis le cache) :
 *   - GET uniquement ;
 *   - bypass TOTAL si un cookie de session est présent ;
 *   - on ne STOCKE que les 200 text/html SANS Set-Cookie ni Cache-Control
 *     privé/no-store ;
 *   - clé = URL complète ; bornes mémoire (LRU + taille max par entrée).
 */

/**
 * Regex détectant la présence d'un cookie de session.
 * Toute requête portant access_token ou refresh_token → rendu frais, jamais
 * mis en cache et jamais servi depuis le cache.
 */
export const SESSION_COOKIE_RE = /(?:^|;\s*)(?:access_token|refresh_token)=/;

/**
 * Regex des paths sitemap proxiés.
 * Accepte /sitemap.xml et /sitemap-<section>-<page>.xml.
 * Rejette les paths contenant des fragments supplémentaires (ex. /sitemap.xml.evil).
 */
export const SITEMAP_PATH_RE = /^\/sitemap(?:-[a-z0-9-]+)?\.xml$/;

/**
 * Prédicat : la requête est-elle un GET anonyme (sans cookie de session) ?
 *
 * @param {import("express").Request} req
 * @returns {boolean}
 */
export const isAnonGet = (req) =>
  req.method === "GET" && !SESSION_COOKIE_RE.test(req.headers.cookie ?? "");

/**
 * Taille maximale d'un corps mis en cache (1 Mo).
 * Les corps plus lourds sont ignorés silencieusement (ex. pages très riches).
 */
export const HTML_CACHE_MAX_BYTES = 1_000_000;

/**
 * Crée le middleware de micro-cache HTML in-process.
 *
 * Chaque appel retourne une instance fraîche (cache Map isolé) — utile pour
 * les tests qui instancient leur propre middleware avec des options contrôlées.
 *
 * @param {object} [opts]
 * @param {boolean} [opts.enabled=true]          - false désactive totalement le cache
 * @param {number}  [opts.ttlMs=60_000]          - durée de vie d'une entrée (ms)
 * @param {number}  [opts.maxEntries=300]        - nombre max d'entrées (LRU)
 * @param {number}  [opts.maxBytes=HTML_CACHE_MAX_BYTES] - taille max par entrée (bytes)
 * @param {() => number} [opts.now=Date.now]     - horloge injectable (tests)
 * @returns {{ middleware: import("express").RequestHandler, clearCache: () => void }}
 */
export function createHtmlCacheMiddleware({
  enabled = true,
  ttlMs = 60_000,
  maxEntries = 300,
  maxBytes = HTML_CACHE_MAX_BYTES,
  now = Date.now,
} = {}) {
  /** @type {Map<string, { body: Buffer, contentType: string, cacheControl?: string, expiry: number }>} */
  const cache = new Map();

  /** Vide le cache (utile dans les tests). */
  const clearCache = () => cache.clear();

  /**
   * Middleware Express : sert le HTML depuis le cache pour les requêtes GET
   * anonymes, et intercepte res.end() pour stocker les nouvelles réponses
   * cachéables.
   *
   * @type {import("express").RequestHandler}
   */
  const middleware = (req, res, next) => {
    if (!enabled || !isAnonGet(req)) return next();
    const key = req.originalUrl;

    const hit = cache.get(key);
    if (hit) {
      if (hit.expiry > now()) {
        cache.delete(key);
        cache.set(key, hit); // LRU touch — rajeunit l'entrée
        res.setHeader("X-SSR-Cache", "HIT");
        if (hit.contentType) res.setHeader("Content-Type", hit.contentType);
        if (hit.cacheControl) res.setHeader("Cache-Control", hit.cacheControl);
        res.statusCode = 200;
        res.end(hit.body);
        return;
      }
      cache.delete(key); // expiré
    }

    res.setHeader("X-SSR-Cache", "MISS");
    const chunks = [];
    const originalWrite = res.write.bind(res);
    const originalEnd = res.end.bind(res);

    res.write = (chunk, encoding, cb) => {
      if (typeof encoding === "function") {
        cb = encoding;
        encoding = undefined;
      }
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      return originalWrite(chunk, encoding, cb);
    };

    res.end = (chunk, encoding, cb) => {
      if (typeof chunk === "function") {
        cb = chunk;
        chunk = undefined;
        encoding = undefined;
      } else if (typeof encoding === "function") {
        cb = encoding;
        encoding = undefined;
      }
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      try {
        const contentType = res.getHeader("content-type");
        const cacheControl = String(res.getHeader("cache-control") ?? "");
        const cacheable =
          res.statusCode === 200 &&
          !res.getHeader("set-cookie") &&
          typeof contentType === "string" &&
          contentType.includes("text/html") &&
          !/\b(?:private|no-store)\b/.test(cacheControl);
        if (cacheable) {
          const body = Buffer.concat(chunks);
          if (body.length > 0 && body.length <= maxBytes) {
            cache.set(key, {
              body,
              contentType,
              cacheControl: cacheControl || undefined,
              expiry: now() + ttlMs,
            });
            while (cache.size > maxEntries) {
              const oldest = cache.keys().next().value;
              if (oldest === undefined) break;
              cache.delete(oldest);
            }
          }
        }
      } catch {
        // Best-effort : on n'empêche jamais l'envoi de la réponse.
      }
      return originalEnd(chunk, encoding, cb);
    };

    next();
  };

  return { middleware, clearCache };
}

/**
 * Crée le handler Express du proxy sitemap.
 *
 * @param {object} [opts]
 * @param {string} [opts.apiOrigin]          - origine de l'API Django (sans slash final)
 * @param {string} [opts.renderBypassToken]  - valeur du header X-Render-Token
 * @param {typeof globalThis.fetch} [opts.fetchFn=fetch] - fetch injectable (tests)
 * @returns {import("express").RequestHandler}
 */
export function createSitemapHandler({
  apiOrigin = "https://api.gamestackr.com",
  renderBypassToken = "",
  fetchFn = fetch,
} = {}) {
  const origin = apiOrigin.replace(/\/$/, "");

  /**
   * @type {import("express").RequestHandler}
   */
  return async (req, res) => {
    try {
      const upstream = await fetchFn(`${origin}${req.path}`, {
        headers: renderBypassToken ? { "X-Render-Token": renderBypassToken } : {},
      });
      if (!upstream.ok) {
        res.status(upstream.status === 404 ? 404 : 502).end();
        return;
      }
      const xml = await upstream.text();
      res.set("Content-Type", "application/xml; charset=utf-8");
      res.set("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
      res.send(xml);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("[htmlCache.mjs] proxy sitemap échoué:", error);
      res.status(502).end();
    }
  };
}
