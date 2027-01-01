// @vitest-environment node
/**
 * Tests SSR de `ssrFetch` — environnement node (import.meta.env.SSR=true).
 *
 * WHY : `ssrFetch` a une logique SSR-only (cache mémoire TTL, X-Render-Token,
 *   retry 429) intégralement sous garde `import.meta.env.SSR`. Ces branches
 *   sont mortes en jsdom → ce fichier utilise l'environnement node pour les
 *   activer. La côté client (pas de cache, pas de retry) est verrouillé dans
 *   routeData.test.tsx.
 *
 * CONTRAINTES :
 *   - `ssrCache` est module-level → `vi.resetModules()` + import dynamique à
 *     chaque test pour garantir un cache vierge.
 *   - `global.fetch` stubbé manuellement (MSW server n'est pas nécessaire ici,
 *     on compte les appels et on contrôle les réponses).
 *   - vi.useFakeTimers() utilisé uniquement pour les tests de TTL (cache).
 *     Pour les retry 429, on mocke setTimeout directement pour éviter de
 *     lancer le setInterval de purge du module à l'infini.
 */

import { HttpResponse, http } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "../msw/server";

// ---------------------------------------------------------------------------
// Helpers — réponses fetch simulées
// ---------------------------------------------------------------------------

function makeOkResponse(data: unknown) {
  return {
    ok: true,
    status: 200,
    json: () => Promise.resolve(data),
    headers: { get: () => null },
  } as unknown as Response;
}

function make429Response(retryAfter?: string) {
  const h: Record<string, string> = {};
  if (retryAfter !== undefined) h["retry-after"] = retryAfter;
  return {
    ok: false,
    status: 429,
    json: () => Promise.resolve({ detail: "throttled" }),
    headers: { get: (name: string) => h[name.toLowerCase()] ?? null },
  } as unknown as Response;
}

function makeErrorResponse(status: number) {
  return {
    ok: false,
    status,
    json: () => Promise.resolve({ detail: "error" }),
    headers: { get: () => null },
  } as unknown as Response;
}

// ---------------------------------------------------------------------------
// Helper — import dynamique avec cache vierge par test
// ---------------------------------------------------------------------------

/**
 * Réimporte `ssrFetch` après resetModules() pour obtenir un cache ssrCache
 * vierge à chaque test (la Map est module-level et persiste sinon).
 */
async function freshSsrFetch(): Promise<(path: string) => Promise<unknown>> {
  vi.resetModules();
  const mod = (await import("@/lib/routeData")) as { ssrFetch: (path: string) => Promise<unknown> };
  return mod.ssrFetch;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

// ---------------------------------------------------------------------------
// Cache mémoire serveur (SSR uniquement)
// ---------------------------------------------------------------------------

describe("ssrFetch — adresse de l'API", () => {
  it("joint Django depuis Node en développement quand seul le navigateur a un proxy", async () => {
    vi.stubEnv("VITE_API_URL", "");
    server.use(
      http.get("http://localhost:8000/v1/genres/rpg/", () => HttpResponse.json({ id: 8 })),
    );
    const ssrFetch = await freshSsrFetch();
    await expect(ssrFetch("/v1/genres/rpg/")).resolves.toEqual({ id: 8 });
  });
});

describe("ssrFetch — cache mémoire serveur", () => {
  it("ne met pas en cache un échec temporaire pour les requêtes suivantes", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(makeErrorResponse(503))
      .mockResolvedValueOnce(makeOkResponse({ id: 17 }));
    vi.stubGlobal("fetch", fetch);
    const ssrFetch = await freshSsrFetch();
    await expect(ssrFetch("/v1/games/test/")).rejects.toMatchObject({ status: 503 });
    await expect(ssrFetch("/v1/games/test/")).resolves.toEqual({ id: 17 });
    await expect(ssrFetch("/v1/games/test/")).resolves.toEqual({ id: 17 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("deux appels au même path → 1 seul fetch upstream (cache hit sur le 2e)", async () => {
    let callCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => {
        callCount++;
        return Promise.resolve(makeOkResponse({ data: "cached" }));
      }),
    );

    const ssrFetch = await freshSsrFetch();

    await ssrFetch("/v1/test/cache-dedup/");
    await ssrFetch("/v1/test/cache-dedup/");

    // 2e appel doit utiliser le cache → 1 seul fetch effectif
    expect(callCount).toBe(1);
  });

  it("entrée expirée (TTL 5 min écoulé) → refetch upstream", async () => {
    vi.useFakeTimers();
    let callCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => {
        callCount++;
        return Promise.resolve(makeOkResponse({ tick: callCount }));
      }),
    );

    const ssrFetch = await freshSsrFetch();

    // Premier appel → fetch + mise en cache
    await ssrFetch("/v1/test/cache-ttl/");
    expect(callCount).toBe(1);

    // Avance l'horloge de 5 min + 1 ms → TTL expiré
    vi.advanceTimersByTime(5 * 60 * 1000 + 1);

    // Deuxième appel → cache expiré, refetch obligatoire
    await ssrFetch("/v1/test/cache-ttl/");
    expect(callCount).toBe(2);
  });

  it("entrée non expirée (< 5 min) → cache utilisé, pas de refetch", async () => {
    vi.useFakeTimers();
    let callCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => {
        callCount++;
        return Promise.resolve(makeOkResponse({ fresh: true }));
      }),
    );

    const ssrFetch = await freshSsrFetch();

    await ssrFetch("/v1/test/cache-fresh/");
    vi.advanceTimersByTime(5 * 60 * 1000 - 1); // juste avant expiration
    await ssrFetch("/v1/test/cache-fresh/");

    expect(callCount).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Header X-Render-Token (SSR uniquement, secret non exposé côté client)
// ---------------------------------------------------------------------------

describe("ssrFetch — header X-Render-Token", () => {
  it("RENDER_BYPASS_TOKEN défini → header X-Render-Token injecté", async () => {
    vi.stubEnv("RENDER_BYPASS_TOKEN", "secret-token-xyz");

    let capturedHeaders: Record<string, string> = {};
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((_url: string, init: RequestInit) => {
        capturedHeaders = (init?.headers as Record<string, string>) ?? {};
        return Promise.resolve(makeOkResponse({}));
      }),
    );

    const ssrFetch = await freshSsrFetch();
    await ssrFetch("/v1/test/token/");

    expect(capturedHeaders["X-Render-Token"]).toBe("secret-token-xyz");
  });

  it("RENDER_BYPASS_TOKEN absent (vide) → pas de header X-Render-Token", async () => {
    // Valeur vide → falsy → la garde process.env.RENDER_BYPASS_TOKEN n'injecte pas
    vi.stubEnv("RENDER_BYPASS_TOKEN", "");

    let capturedHeaders: Record<string, string> = {};
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((_url: string, init: RequestInit) => {
        capturedHeaders = (init?.headers as Record<string, string>) ?? {};
        return Promise.resolve(makeOkResponse({}));
      }),
    );

    const ssrFetch = await freshSsrFetch();
    await ssrFetch("/v1/test/no-token/");

    expect(capturedHeaders["X-Render-Token"]).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Retry sur 429 (SSR uniquement)
// Pour les retry, on mocke setTimeout pour qu'il soit immédiat (évite le
// setInterval de purge du module qui tourne indéfiniment avec fake timers).
// ---------------------------------------------------------------------------

describe("ssrFetch — retry 429", () => {
  it("429 avec Retry-After numérique > 0 → retry réussi après l'attente", async () => {
    // Rendre setTimeout immédiat pour ne pas attendre les vraies secondes
    vi.spyOn(globalThis, "setTimeout").mockImplementation((fn: TimerHandler) => {
      if (typeof fn === "function") fn();
      return 0 as unknown as ReturnType<typeof setTimeout>;
    });

    let callCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) return Promise.resolve(make429Response("3"));
        return Promise.resolve(makeOkResponse({ ok: true }));
      }),
    );

    const ssrFetch = await freshSsrFetch();
    const result = await ssrFetch("/v1/test/retry-after/");

    expect(result).toEqual({ ok: true });
    expect(callCount).toBe(2);
  });

  it("429 sans Retry-After → backoff exponentiel 2^attempt * 1000ms (attempt=0 → 1000ms)", async () => {
    const capturedDelays: number[] = [];
    vi.spyOn(globalThis, "setTimeout").mockImplementation((fn: TimerHandler, delay?: number) => {
      capturedDelays.push(delay ?? 0);
      if (typeof fn === "function") fn();
      return 0 as unknown as ReturnType<typeof setTimeout>;
    });

    let callCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) return Promise.resolve(make429Response()); // pas de Retry-After
        return Promise.resolve(makeOkResponse({ ok: true }));
      }),
    );

    const ssrFetch = await freshSsrFetch();
    await ssrFetch("/v1/test/retry-backoff/");

    // attempt=0 → 2^0 * 1000 = 1000ms
    expect(capturedDelays[0]).toBe(1000);
  });

  it("429 x4 (> 3 retries) → throw Error contenant '429'", async () => {
    vi.spyOn(globalThis, "setTimeout").mockImplementation((fn: TimerHandler) => {
      if (typeof fn === "function") fn();
      return 0 as unknown as ReturnType<typeof setTimeout>;
    });

    // Toujours 429 — dépasse la limite de 3 retries
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(make429Response()));

    const ssrFetch = await freshSsrFetch();

    await expect(ssrFetch("/v1/test/retry-exhausted/")).rejects.toThrow(/429/);
  });

  it("4e tentative après 3 retries → fetch appelé exactement 4 fois avant le throw", async () => {
    vi.spyOn(globalThis, "setTimeout").mockImplementation((fn: TimerHandler) => {
      if (typeof fn === "function") fn();
      return 0 as unknown as ReturnType<typeof setTimeout>;
    });

    let callCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => {
        callCount++;
        return Promise.resolve(make429Response());
      }),
    );

    const ssrFetch = await freshSsrFetch();

    await expect(ssrFetch("/v1/test/retry-count/")).rejects.toThrow(/429/);
    // attempt 0,1,2 → retry ; attempt 3 → 429 non-retried → throw
    // donc 4 appels au total (attempt 0, 1, 2, 3)
    expect(callCount).toBe(4);
  });
});

// ---------------------------------------------------------------------------
// Réponse non-ok → throw avec le path dans le message
// ---------------------------------------------------------------------------

describe("ssrFetch — erreur HTTP non-ok", () => {
  it("réponse 404 → throw Error avec le path dans le message", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(makeErrorResponse(404)));

    const ssrFetch = await freshSsrFetch();

    await expect(ssrFetch("/v1/test/not-found/")).rejects.toThrow("/v1/test/not-found/");
  });

  it("réponse 500 → throw Error avec le statut dans le message", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(makeErrorResponse(500)));

    const ssrFetch = await freshSsrFetch();

    await expect(ssrFetch("/v1/test/server-error/")).rejects.toThrow("500");
  });
});
