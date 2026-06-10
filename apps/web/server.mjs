/**
 * Serveur SSR de production (app Node / Passenger sur o2switch).
 *
 * WHY : la web app est en `ssr: true` → chaque requête est rendue côté serveur
 *   par React Router (build/server) ; les assets fingerprintés et fichiers
 *   statiques (favicon, og-default, robots.txt, llms.txt…) sont servis depuis
 *   build/client. Sert de fichier de démarrage à l'app Node cPanel/Passenger
 *   (cf. deploy/o2switch/README-web-ssr.md).
 *
 * ⚠️ Contraintes Passenger :
 *   - PAS de top-level `await` avant `app.listen()` : Passenger détecte le
 *     serveur quand `listen()` est appelé pendant le chargement SYNCHRONE du
 *     module. Un `await import(build)` top-level différerait `listen()` → l'app
 *     est vue comme « exited prematurely ». On importe donc le build en tâche de
 *     fond et le handler attend cette promise (résolue dès le 1er tick).
 *   - `process.env.PORT` peut être un chemin de socket (string) injecté par
 *     Passenger : on le passe TEL QUEL à `listen()` (Node gère port numérique
 *     OU socket Unix). Pas de `Number()` qui le casserait.
 *   - Chemins résolus via `import.meta.dirname` (et non le CWD, que Passenger
 *     peut fixer ailleurs) pour servir les statiques.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequestHandler } from "@react-router/express";
import compression from "compression";
import express from "express";

// `import.meta.dirname` n'existe qu'à partir de Node 20.11 ; fallback universel
// (Node 18+) via fileURLToPath pour ne jamais throw au chargement si la version
// Node de l'hébergeur est plus ancienne.
const root = import.meta.dirname ?? path.dirname(fileURLToPath(import.meta.url));

// Build importé UNE fois au chargement, en tâche de fond (pas de top-level await).
// `() => buildPromise` est ré-évalué par createRequestHandler à chaque requête :
// la promise est déjà résolue (module ESM caché par Node), mais RR re-dérive son
// arbre de routes à chaque appel — coût faible (quelques µs sur ~30 routes), pas
// strictement nul. Acceptable, et c'est le pattern attendu pour Passenger (cf.
// l'en-tête : listen() doit rester synchrone, donc pas d'await ici).
const buildPromise = import("./build/server/index.js");

const app = express();
app.disable("x-powered-by");

// Headers de sécurité — middleware maison (zéro dépendance, pas de helmet),
// enregistré EN PREMIER pour couvrir TOUTES les réponses : HTML SSR, HIT du
// micro-cache HTML ci-dessous, statiques express.static et proxy sitemap.
// Volontairement SANS Content-Security-Policy ni Strict-Transport-Security :
// les activer derrière Passenger/o2switch (scripts inline du SSR React Router,
// terminaison TLS gérée en amont) demande un audit dédié — risque de casse.
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});

app.use(compression());

// Assets fingerprintés Vite (immuables) : cache long.
app.use(
  "/assets",
  express.static(path.join(root, "build/client/assets"), { immutable: true, maxAge: "1y" }),
);
// Autres fichiers statiques (favicon.svg, og-default.png, robots.txt, llms.txt,
// manifest…) : cache court.
app.use(express.static(path.join(root, "build/client"), { maxAge: "1h" }));

// Sitemap : généré par l'API Django (sitemap index + enfants paginés, cf.
// apps/api/apps/catalogs/sitemap.py). robots.txt annonce gamestackr.com/sitemap.xml,
// mais le XML est produit par l'API. On le PROXIE ici (plutôt qu'un 301 cross-host)
// pour que l'index ET les enfants `/sitemap-<section>-<page>.xml` soient servis
// SUR gamestackr.com : URLs de pages, index et enfants partagent le même host
// (zéro cross-host à vérifier en Search Console). DOIT précéder le handler SSR
// catch-all, sinon `/sitemap*.xml` renvoie le HTML React. `X-Render-Token`
// exempte la requête first-party des throttles DRF (cf. core/throttling.py).
const SITEMAP_API_ORIGIN = (process.env.SITEMAP_API_ORIGIN ?? "https://api.gamestackr.com").replace(
  /\/$/,
  "",
);
const RENDER_BYPASS_TOKEN = process.env.RENDER_BYPASS_TOKEN ?? "";
// Index (`/sitemap.xml`) + enfants (`/sitemap-genres-1.xml`, `/sitemap-age-ratings-2.xml`…).
const SITEMAP_PATH_RE = /^\/sitemap(?:-[a-z0-9-]+)?\.xml$/;

app.get(SITEMAP_PATH_RE, async (req, res) => {
  try {
    const upstream = await fetch(`${SITEMAP_API_ORIGIN}${req.path}`, {
      headers: RENDER_BYPASS_TOKEN ? { "X-Render-Token": RENDER_BYPASS_TOKEN } : {},
    });
    if (!upstream.ok) {
      // 404 API (section vide / page hors borne) → 404 ; autre → 502.
      res.status(upstream.status === 404 ? 404 : 502).end();
      return;
    }
    const xml = await upstream.text();
    res.set("Content-Type", "application/xml; charset=utf-8");
    res.set("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
    res.send(xml);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("[server.mjs] proxy sitemap échoué:", error);
    res.status(502).end();
  }
});

/**
 * Micro-cache HTML in-process (#7) — borne le CPU de rendu SSR sous le crawl.
 *
 * WHY : en `ssr: true`, chaque requête HTML = un rendu React complet sur le Node
 *   Passenger mutualisé. Un crawler parcourant 10 000 URLs = 10 000 rendus. Ce
 *   cache LRU en mémoire (process long-vécu) sert le HTML déjà rendu aux requêtes
 *   ANONYMES, ramenant un crawl à ~N rendus *distincts* par fenêtre de TTL. C'est
 *   le « cœur du fix » de scalabilité SEO : zéro service tiers, zéro CDN.
 * SÛRETÉ (ne JAMAIS servir de contenu personnalisé depuis le cache) :
 *   - GET uniquement ;
 *   - bypass TOTAL si un cookie de session est présent (utilisateur connecté →
 *     toujours un rendu frais, jamais mis en cache) ;
 *   - on ne STOCKE que les `200 text/html` SANS `Set-Cookie` ni `Cache-Control`
 *     privé/no-store (une réponse qui pose un cookie est personnalisée) ;
 *   - clé = URL complète ; bornes mémoire (LRU + taille max par entrée).
 * Best-effort : toute anomalie retombe silencieusement sur le rendu SSR normal.
 * Désactivable via `SSR_HTML_CACHE_DISABLED=1` (ex. debug en prod).
 */
const HTML_CACHE_ENABLED = process.env.SSR_HTML_CACHE_DISABLED !== "1";
const HTML_CACHE_TTL_MS = Number(process.env.SSR_HTML_CACHE_TTL_MS) || 60_000;
const HTML_CACHE_MAX_ENTRIES = Number(process.env.SSR_HTML_CACHE_MAX_ENTRIES) || 300;
const HTML_CACHE_MAX_BYTES = 1_000_000; // 1 Mo/entrée : au-delà, on ne cache pas.
// Cookies d'auth web (cf. apps/api/apps/users/auth/cookie_auth.py) : leur
// présence signe une session → on ne touche jamais au cache pour ces requêtes.
const SESSION_COOKIE_RE = /(?:^|;\s*)(?:access_token|refresh_token)=/;
// `Map` = LRU naturel (ordre d'insertion préservé) : sur un hit on delete+set
// pour « rajeunir » l'entrée, et on évince depuis la tête (la plus ancienne).
const htmlCache = new Map();

const isAnonGet = (req) =>
  req.method === "GET" && !SESSION_COOKIE_RE.test(req.headers.cookie ?? "");

app.use((req, res, next) => {
  if (!HTML_CACHE_ENABLED || !isAnonGet(req)) return next();
  const key = req.originalUrl;

  const hit = htmlCache.get(key);
  if (hit) {
    if (hit.expiry > Date.now()) {
      htmlCache.delete(key);
      htmlCache.set(key, hit); // LRU touch
      res.setHeader("X-SSR-Cache", "HIT");
      if (hit.contentType) res.setHeader("Content-Type", hit.contentType);
      // Rejoue le Cache-Control posé par le `headers` export de la route (sinon
      // une réponse servie depuis le cache perdrait ses directives navigateur/amont).
      if (hit.cacheControl) res.setHeader("Cache-Control", hit.cacheControl);
      res.statusCode = 200;
      res.end(hit.body);
      return;
    }
    htmlCache.delete(key); // expiré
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
        if (body.length > 0 && body.length <= HTML_CACHE_MAX_BYTES) {
          htmlCache.set(key, {
            body,
            contentType,
            cacheControl: cacheControl || undefined,
            expiry: Date.now() + HTML_CACHE_TTL_MS,
          });
          while (htmlCache.size > HTML_CACHE_MAX_ENTRIES) {
            const oldest = htmlCache.keys().next().value;
            if (oldest === undefined) break;
            htmlCache.delete(oldest);
          }
        }
      }
    } catch {
      // Best-effort : on n'empêche jamais l'envoi de la réponse.
    }
    return originalEnd(chunk, encoding, cb);
  };

  next();
});

// Tout le reste → handler SSR React Router (rend la route demandée). On utilise
// `app.use` sans chemin (catch-all) plutôt que `app.all("*")` : compatible
// express 4 ET 5 (express 5 / path-to-regexp v8 rejette le wildcard "*" nu).
app.use(
  createRequestHandler({ build: () => buildPromise, mode: process.env.NODE_ENV ?? "production" }),
);

// Surface toute erreur de démarrage dans le log Passenger : sans ça, un échec
// d'import du build ou une exception apparaîtrait comme un « exited prematurely »
// muet, impossible à diagnostiquer.
buildPromise.catch((error) => {
  // eslint-disable-next-line no-console
  console.error("[server.mjs] échec de l'import build/server/index.js:", error);
});
process.on("unhandledRejection", (error) => {
  // eslint-disable-next-line no-console
  console.error("[server.mjs] unhandledRejection:", error);
});
process.on("uncaughtException", (error) => {
  // eslint-disable-next-line no-console
  console.error("[server.mjs] uncaughtException:", error);
});

// `listen()` appelé SYNCHRONIQUEMENT (aucun await avant) → Passenger détecte le
// serveur. `PORT` passé tel quel (port numérique en standalone, ou chemin de
// socket Unix injecté par Passenger).
const port = process.env.PORT || 3000;
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Gamestackr SSR server prêt (port/socket: ${port})`);
});
