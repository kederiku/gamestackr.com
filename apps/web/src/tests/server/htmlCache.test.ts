// @vitest-environment node
/**
 * Tests du micro-cache HTML in-process et du proxy sitemap.
 *
 * WHY : le prédicat de sûreté (isAnonGet) empêche de servir du HTML
 *   personnalisé (page d'un utilisateur connecté) à des anonymes — un leak
 *   de données utilisateur en cas de régression. Ce fichier verrouille les
 *   invariants de sécurité, de cache LRU et du proxy sitemap.
 *
 * Environnement : Node (pas jsdom) — on teste un middleware Express avec un
 *   vrai serveur HTTP démarré en mémoire (port 0 = port libre choisi par l'OS).
 */

import * as http from "node:http";
import type * as net from "node:net";
import {
  createHtmlCacheMiddleware,
  createSitemapHandler,
  HTML_CACHE_MAX_BYTES,
  isAnonGet,
  SESSION_COOKIE_RE,
  SITEMAP_PATH_RE,
} from "@server/htmlCache.mjs";
import express from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// express 5 n'embarque pas de types et @types/express n'est pas installé :
// alias locaux minimaux pour typer la mini-app de test.
// biome-ignore lint/suspicious/noExplicitAny: express non typé — surface req volontairement libre dans ce test serveur
type ExpressReq = any;
// biome-ignore lint/suspicious/noExplicitAny: express non typé — surface res volontairement libre dans ce test serveur
type ExpressRes = any;
type ExpressApp = ReturnType<typeof express>;
type ExpressHandler = (req: ExpressReq, res: ExpressRes, next: () => void) => void;

// ---------------------------------------------------------------------------
// Helpers HTTP (substitut à supertest sans dépendance externe)
// ---------------------------------------------------------------------------

/**
 * Démarre une mini-app Express sur un port libre et retourne un objet
 * exposant `request()` pour envoyer des requêtes + `close()` pour arrêter.
 */
function startTestServer(app: ExpressApp): Promise<{
  request: (opts: {
    path: string;
    method?: string;
    headers?: Record<string, string>;
    body?: string;
  }) => Promise<{ status: number; headers: Record<string, string>; body: string }>;
  close: () => Promise<void>;
}> {
  return new Promise((resolve, reject) => {
    // app.listen (plutôt que http.createServer(app)) : évite le conflit de
    // signatures entre les types Express et RequestListener de node:http.
    const server: http.Server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address() as net.AddressInfo;
      const _baseUrl = `http://127.0.0.1:${addr.port}`;

      const request = (opts: {
        path: string;
        method?: string;
        headers?: Record<string, string>;
        body?: string;
      }) =>
        new Promise<{ status: number; headers: Record<string, string>; body: string }>(
          (res, rej) => {
            const method = opts.method ?? "GET";
            const reqOpts: http.RequestOptions = {
              hostname: "127.0.0.1",
              port: addr.port,
              path: opts.path,
              method,
              headers: { host: "localhost", ...(opts.headers ?? {}) },
            };
            const req = http.request(reqOpts, (resp) => {
              const chunks: Buffer[] = [];
              resp.on("data", (c: Buffer) => chunks.push(c));
              resp.on("end", () => {
                res({
                  status: resp.statusCode ?? 0,
                  headers: resp.headers as Record<string, string>,
                  body: Buffer.concat(chunks).toString("utf-8"),
                });
              });
            });
            req.on("error", rej);
            if (opts.body) req.write(opts.body);
            req.end();
          },
        );

      const close = () => new Promise<void>((res) => server.close(() => res()));

      resolve({ request, close });
    });
    server.on("error", reject);
  });
}

/**
 * Crée une mini-app Express avec le middleware fourni + un handler de fallback
 * qui répond avec le corps/status/headers donnés.
 */
function makeApp(
  middlewares: ExpressHandler[],
  fallback: (req: ExpressReq, res: ExpressRes) => void,
) {
  const app = express();
  app.disable("x-powered-by");
  for (const mw of middlewares) app.use(mw);
  app.use(fallback);
  return app;
}

// ---------------------------------------------------------------------------
// Tests des utilitaires exportés
// ---------------------------------------------------------------------------

describe("SESSION_COOKIE_RE — détection des cookies de session", () => {
  it("détecte access_token seul", () => {
    expect(SESSION_COOKIE_RE.test("access_token=abc")).toBe(true);
  });

  it("détecte refresh_token seul", () => {
    expect(SESSION_COOKIE_RE.test("refresh_token=xyz")).toBe(true);
  });

  it("détecte access_token au milieu d'autres cookies", () => {
    expect(SESSION_COOKIE_RE.test("foo=bar; access_token=abc; baz=qux")).toBe(true);
  });

  it("détecte refresh_token au milieu d'autres cookies", () => {
    expect(SESSION_COOKIE_RE.test("foo=bar; refresh_token=abc")).toBe(true);
  });

  it("ne détecte pas un cookie sans token de session", () => {
    expect(SESSION_COOKIE_RE.test("csrftoken=xyz; sessionid=abc")).toBe(false);
  });

  it("ne détecte pas un préfixe partiel (ex. my_access_token)", () => {
    // La regex requiert ^|;\s* avant le nom — un nom préfixé ne devrait pas matcher.
    // Comportement actuel : regex ne matche PAS "my_access_token=" (figer tel quel).
    expect(SESSION_COOKIE_RE.test("my_access_token=abc")).toBe(false);
  });
});

describe("SITEMAP_PATH_RE — regex de path sitemap", () => {
  it("accepte /sitemap.xml", () => {
    expect(SITEMAP_PATH_RE.test("/sitemap.xml")).toBe(true);
  });

  it("accepte /sitemap-genres-1.xml", () => {
    expect(SITEMAP_PATH_RE.test("/sitemap-genres-1.xml")).toBe(true);
  });

  it("accepte /sitemap-age-ratings-2.xml", () => {
    expect(SITEMAP_PATH_RE.test("/sitemap-age-ratings-2.xml")).toBe(true);
  });

  it("rejette /sitemap.xml.evil", () => {
    expect(SITEMAP_PATH_RE.test("/sitemap.xml.evil")).toBe(false);
  });

  it("rejette /sitemap (sans .xml)", () => {
    expect(SITEMAP_PATH_RE.test("/sitemap")).toBe(false);
  });

  it("rejette /sitemap-UPPER.xml (majuscules dans le segment)", () => {
    expect(SITEMAP_PATH_RE.test("/sitemap-UPPER.xml")).toBe(false);
  });
});

describe("isAnonGet — prédicat d'anonymat", () => {
  const makeReq = (method: string, cookie?: string) => ({
    method,
    headers: { cookie: cookie ?? "" },
  });

  it("GET sans cookie → vrai", () => {
    expect(isAnonGet(makeReq("GET"))).toBe(true);
  });

  it("POST sans cookie → faux", () => {
    expect(isAnonGet(makeReq("POST"))).toBe(false);
  });

  it("GET avec access_token → faux", () => {
    expect(isAnonGet(makeReq("GET", "access_token=abc"))).toBe(false);
  });

  it("GET avec refresh_token → faux", () => {
    expect(isAnonGet(makeReq("GET", "foo=bar; refresh_token=xyz"))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Tests d'intégration du middleware de cache HTML
// ---------------------------------------------------------------------------

describe("createHtmlCacheMiddleware — comportement HTTP", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;
  let callCount: number;

  // Crée une app fraîche avant chaque test pour isoler le cache.
  beforeEach(async () => {
    callCount = 0;
    const { middleware } = createHtmlCacheMiddleware({ ttlMs: 5_000, maxEntries: 3 });
    const app = makeApp([middleware], (_req, res) => {
      callCount++;
      res.set("Content-Type", "text/html; charset=utf-8");
      res.status(200).send("<html><body>Hello</body></html>");
    });
    server = await startTestServer(app);
  });

  afterEach(async () => {
    await server.close();
  });

  it("GET anonyme 200 text/html → stocké, 2e requête X-SSR-Cache: HIT", async () => {
    const r1 = await server.request({ path: "/page-test" });
    expect(r1.status).toBe(200);
    expect(r1.headers["x-ssr-cache"]).toBe("MISS");

    const r2 = await server.request({ path: "/page-test" });
    expect(r2.status).toBe(200);
    expect(r2.headers["x-ssr-cache"]).toBe("HIT");
    // Le handler SSR ne doit pas être rappelé sur le HIT.
    expect(callCount).toBe(1);
  });

  it("HIT rejoue Content-Type et Cache-Control de la réponse originale", async () => {
    // Réponse avec Cache-Control explicite.
    const { middleware } = createHtmlCacheMiddleware({ ttlMs: 5_000 });
    const app2 = makeApp([middleware], (_req, res) => {
      res.set("Content-Type", "text/html; charset=utf-8");
      res.set("Cache-Control", "public, max-age=600");
      res.status(200).send("<html>cached with cc</html>");
    });
    const srv = await startTestServer(app2);
    try {
      await srv.request({ path: "/cc-page" }); // MISS
      const r2 = await srv.request({ path: "/cc-page" }); // HIT
      expect(r2.headers["x-ssr-cache"]).toBe("HIT");
      expect(r2.headers["content-type"]).toContain("text/html");
      expect(r2.headers["cache-control"]).toBe("public, max-age=600");
    } finally {
      await srv.close();
    }
  });

  it("requête avec cookie access_token → bypass total (ni lecture ni écriture)", async () => {
    // Premier GET anonyme pour éventuellement pré-remplir le cache.
    await server.request({ path: "/secure-page" }); // MISS
    // Même URL avec cookie de session → ne doit pas retourner HIT.
    const r = await server.request({
      path: "/secure-page",
      headers: { cookie: "access_token=eyJhbGci" },
    });
    // Pas de X-SSR-Cache (ou en tout cas pas HIT).
    expect(r.headers["x-ssr-cache"]).not.toBe("HIT");
    expect(r.headers["x-ssr-cache"]).toBeUndefined();
  });

  it("requête avec cookie refresh_token → bypass total", async () => {
    await server.request({ path: "/refresh-page" }); // pré-chauffe anonyme
    const r = await server.request({
      path: "/refresh-page",
      headers: { cookie: "refresh_token=abc123" },
    });
    expect(r.headers["x-ssr-cache"]).toBeUndefined();
  });

  it("méthode POST → bypass total (pas de MISS ni HIT)", async () => {
    const r = await server.request({ path: "/form", method: "POST" });
    expect(r.headers["x-ssr-cache"]).toBeUndefined();
  });

  it("réponse avec Set-Cookie → jamais stockée", async () => {
    const { middleware } = createHtmlCacheMiddleware({ ttlMs: 5_000 });
    const app2 = makeApp([middleware], (_req, res) => {
      res.set("Content-Type", "text/html; charset=utf-8");
      res.set("Set-Cookie", "session=xyz; Path=/");
      res.status(200).send("<html>personalized</html>");
    });
    const srv = await startTestServer(app2);
    try {
      const r1 = await srv.request({ path: "/personalized" });
      expect(r1.headers["x-ssr-cache"]).toBe("MISS");
      const r2 = await srv.request({ path: "/personalized" });
      // Toujours MISS car jamais stockée.
      expect(r2.headers["x-ssr-cache"]).toBe("MISS");
    } finally {
      await srv.close();
    }
  });

  it("réponse avec Cache-Control: private → jamais stockée", async () => {
    const { middleware } = createHtmlCacheMiddleware({ ttlMs: 5_000 });
    const app2 = makeApp([middleware], (_req, res) => {
      res.set("Content-Type", "text/html; charset=utf-8");
      res.set("Cache-Control", "private, max-age=0");
      res.status(200).send("<html>private</html>");
    });
    const srv = await startTestServer(app2);
    try {
      await srv.request({ path: "/private-page" });
      const r2 = await srv.request({ path: "/private-page" });
      expect(r2.headers["x-ssr-cache"]).toBe("MISS");
    } finally {
      await srv.close();
    }
  });

  it("réponse avec Cache-Control: no-store → jamais stockée", async () => {
    const { middleware } = createHtmlCacheMiddleware({ ttlMs: 5_000 });
    const app2 = makeApp([middleware], (_req, res) => {
      res.set("Content-Type", "text/html; charset=utf-8");
      res.set("Cache-Control", "no-store");
      res.status(200).send("<html>no-store</html>");
    });
    const srv = await startTestServer(app2);
    try {
      await srv.request({ path: "/no-store-page" });
      const r2 = await srv.request({ path: "/no-store-page" });
      expect(r2.headers["x-ssr-cache"]).toBe("MISS");
    } finally {
      await srv.close();
    }
  });

  it("statut non-200 → jamais stocké", async () => {
    const { middleware } = createHtmlCacheMiddleware({ ttlMs: 5_000 });
    const app2 = makeApp([middleware], (_req, res) => {
      res.set("Content-Type", "text/html; charset=utf-8");
      res.status(404).send("<html>not found</html>");
    });
    const srv = await startTestServer(app2);
    try {
      await srv.request({ path: "/missing" });
      const r2 = await srv.request({ path: "/missing" });
      expect(r2.headers["x-ssr-cache"]).toBe("MISS");
    } finally {
      await srv.close();
    }
  });

  it("content-type non-HTML → jamais stocké", async () => {
    const { middleware } = createHtmlCacheMiddleware({ ttlMs: 5_000 });
    const app2 = makeApp([middleware], (_req, res) => {
      res.set("Content-Type", "application/json");
      res.status(200).send('{"ok": true}');
    });
    const srv = await startTestServer(app2);
    try {
      await srv.request({ path: "/api-json" });
      const r2 = await srv.request({ path: "/api-json" });
      expect(r2.headers["x-ssr-cache"]).toBe("MISS");
    } finally {
      await srv.close();
    }
  });

  it("body > 1 Mo → jamais stocké", async () => {
    const hugeBody = `<html>${"x".repeat(HTML_CACHE_MAX_BYTES + 1)}</html>`;
    const { middleware } = createHtmlCacheMiddleware({ ttlMs: 5_000 });
    const app2 = makeApp([middleware], (_req, res) => {
      res.set("Content-Type", "text/html; charset=utf-8");
      res.status(200).send(hugeBody);
    });
    const srv = await startTestServer(app2);
    try {
      await srv.request({ path: "/huge" });
      const r2 = await srv.request({ path: "/huge" });
      expect(r2.headers["x-ssr-cache"]).toBe("MISS");
    } finally {
      await srv.close();
    }
  });

  it("TTL expiré → re-rendu (MISS + nouveau rendu)", async () => {
    // Horloge artificielle : on contrôle `now()`.
    let fakeNow = 1_000_000;
    const { middleware } = createHtmlCacheMiddleware({ ttlMs: 1_000, now: () => fakeNow });
    const app2 = makeApp([middleware], (_req, res) => {
      res.set("Content-Type", "text/html; charset=utf-8");
      res.status(200).send("<html>time-sensitive</html>");
    });
    const srv = await startTestServer(app2);
    try {
      const r1 = await srv.request({ path: "/ttl-page" });
      expect(r1.headers["x-ssr-cache"]).toBe("MISS");

      // HIT dans la fenêtre TTL.
      fakeNow = 1_000_500; // +500 ms < 1000 ms TTL
      const r2 = await srv.request({ path: "/ttl-page" });
      expect(r2.headers["x-ssr-cache"]).toBe("HIT");

      // Après expiration.
      fakeNow = 1_002_000; // +2000 ms > TTL
      const r3 = await srv.request({ path: "/ttl-page" });
      expect(r3.headers["x-ssr-cache"]).toBe("MISS");
    } finally {
      await srv.close();
    }
  });

  it("éviction LRU au-delà de maxEntries — la plus ancienne sort, un HIT rajeunit", async () => {
    // maxEntries=3, on va peupler 3 entrées puis en ajouter une 4e.
    // L'entrée la plus ancienne (/lru-a) doit être évincée.
    const { middleware } = createHtmlCacheMiddleware({ ttlMs: 60_000, maxEntries: 3 });
    let renderCount = 0;
    const app2 = makeApp([middleware], (req, res) => {
      renderCount++;
      res.set("Content-Type", "text/html; charset=utf-8");
      res.status(200).send(`<html>${req.path}</html>`);
    });
    const srv = await startTestServer(app2);
    try {
      // Peuple 3 entrées dans l'ordre a, b, c.
      await srv.request({ path: "/lru-a" });
      await srv.request({ path: "/lru-b" });
      await srv.request({ path: "/lru-c" });
      expect(renderCount).toBe(3);

      // Rajeunit /lru-b (HIT → elle n'est plus la 2e mais la dernière dans le LRU).
      const hitB = await srv.request({ path: "/lru-b" });
      expect(hitB.headers["x-ssr-cache"]).toBe("HIT");

      // Ajout d'une 4e entrée → dépasse maxEntries=3 → évince /lru-a (la plus ancienne).
      await srv.request({ path: "/lru-d" });

      // /lru-a doit avoir été évincée → MISS sur la prochaine requête.
      const r = await srv.request({ path: "/lru-a" });
      expect(r.headers["x-ssr-cache"]).toBe("MISS");

      // /lru-b est toujours en cache (rajeunie avant l'éviction).
      const rB = await srv.request({ path: "/lru-b" });
      expect(rB.headers["x-ssr-cache"]).toBe("HIT");
    } finally {
      await srv.close();
    }
  });

  it("SSR_HTML_CACHE_DISABLED=1 → middleware désactivé, aucun X-SSR-Cache", async () => {
    const { middleware } = createHtmlCacheMiddleware({ enabled: false });
    const app2 = makeApp([middleware], (_req, res) => {
      res.set("Content-Type", "text/html; charset=utf-8");
      res.status(200).send("<html>disabled</html>");
    });
    const srv = await startTestServer(app2);
    try {
      const r1 = await srv.request({ path: "/disabled" });
      expect(r1.headers["x-ssr-cache"]).toBeUndefined();
      const r2 = await srv.request({ path: "/disabled" });
      expect(r2.headers["x-ssr-cache"]).toBeUndefined();
    } finally {
      await srv.close();
    }
  });
});

// ---------------------------------------------------------------------------
// Tests d'intégration du proxy sitemap
// ---------------------------------------------------------------------------

describe("createSitemapHandler — proxy sitemap", () => {
  /** fetch injectable : retourne une Response configurable. */
  const makeFetchFn =
    (status: number, body = "", contentType = "application/xml") =>
    async (_url: URL | RequestInfo, _opts?: RequestInit): Promise<Response> => {
      if (status === 0) throw new Error("network failure");
      return new Response(body, {
        status,
        headers: { "content-type": contentType },
      });
    };

  function makeSitemapApp(fetchFn: typeof fetch) {
    const app = express();
    app.disable("x-powered-by");
    app.get(SITEMAP_PATH_RE, createSitemapHandler({ fetchFn }));
    return app;
  }

  it("upstream 200 → 200, Content-Type application/xml, Cache-Control, body transmis", async () => {
    const xml = '<?xml version="1.0"?><urlset/>';
    const srv = await startTestServer(makeSitemapApp(makeFetchFn(200, xml)));
    try {
      const r = await srv.request({ path: "/sitemap.xml" });
      expect(r.status).toBe(200);
      expect(r.headers["content-type"]).toContain("application/xml");
      expect(r.headers["cache-control"]).toContain("max-age=3600");
      expect(r.body).toBe(xml);
    } finally {
      await srv.close();
    }
  });

  it("upstream 404 → 404", async () => {
    const srv = await startTestServer(makeSitemapApp(makeFetchFn(404)));
    try {
      const r = await srv.request({ path: "/sitemap-missing-1.xml" });
      expect(r.status).toBe(404);
    } finally {
      await srv.close();
    }
  });

  it("upstream 500 → 502", async () => {
    const srv = await startTestServer(makeSitemapApp(makeFetchFn(500)));
    try {
      const r = await srv.request({ path: "/sitemap.xml" });
      expect(r.status).toBe(502);
    } finally {
      await srv.close();
    }
  });

  it("fetch qui throw → 502", async () => {
    const srv = await startTestServer(makeSitemapApp(makeFetchFn(0)));
    try {
      const r = await srv.request({ path: "/sitemap.xml" });
      expect(r.status).toBe(502);
    } finally {
      await srv.close();
    }
  });

  it("X-Render-Token transmis à l'upstream quand configuré", async () => {
    let capturedHeaders: Record<string, string> = {};
    const capturingFetch = async (
      _url: URL | RequestInfo,
      opts?: RequestInit,
    ): Promise<Response> => {
      capturedHeaders = (opts?.headers ?? {}) as Record<string, string>;
      return new Response("<?xml?>", { status: 200 });
    };
    const app = express();
    app.disable("x-powered-by");
    app.get(
      SITEMAP_PATH_RE,
      createSitemapHandler({ renderBypassToken: "secret-token", fetchFn: capturingFetch }),
    );
    const srv = await startTestServer(app);
    try {
      await srv.request({ path: "/sitemap.xml" });
      expect(capturedHeaders["X-Render-Token"]).toBe("secret-token");
    } finally {
      await srv.close();
    }
  });

  it("sans renderBypassToken → aucun header X-Render-Token envoyé à l'upstream", async () => {
    let capturedHeaders: Record<string, string> = {};
    const capturingFetch = async (
      _url: URL | RequestInfo,
      opts?: RequestInit,
    ): Promise<Response> => {
      capturedHeaders = (opts?.headers ?? {}) as Record<string, string>;
      return new Response("<?xml?>", { status: 200 });
    };
    const app = express();
    app.disable("x-powered-by");
    app.get(
      SITEMAP_PATH_RE,
      createSitemapHandler({ renderBypassToken: "", fetchFn: capturingFetch }),
    );
    const srv = await startTestServer(app);
    try {
      await srv.request({ path: "/sitemap.xml" });
      expect(capturedHeaders["X-Render-Token"]).toBeUndefined();
    } finally {
      await srv.close();
    }
  });

  it("path /sitemap-genres-1.xml transmis à l'upstream avec le bon chemin", async () => {
    let capturedUrl = "";
    const capturingFetch = async (url: URL | RequestInfo): Promise<Response> => {
      capturedUrl = url.toString();
      return new Response("<?xml?>", { status: 200 });
    };
    const app = express();
    app.disable("x-powered-by");
    app.get(
      SITEMAP_PATH_RE,
      createSitemapHandler({ apiOrigin: "https://api.example.com", fetchFn: capturingFetch }),
    );
    const srv = await startTestServer(app);
    try {
      await srv.request({ path: "/sitemap-genres-1.xml" });
      expect(capturedUrl).toBe("https://api.example.com/sitemap-genres-1.xml");
    } finally {
      await srv.close();
    }
  });

  it("path /sitemap.xml.evil → 404 (ne matche pas SITEMAP_PATH_RE, 404 Express)", async () => {
    // SITEMAP_PATH_RE n'intercepte pas ce chemin → Express renvoie 404 par défaut.
    const srv = await startTestServer(makeSitemapApp(makeFetchFn(200, "<?xml?>")));
    try {
      const r = await srv.request({ path: "/sitemap.xml.evil" });
      expect(r.status).toBe(404);
    } finally {
      await srv.close();
    }
  });
});
