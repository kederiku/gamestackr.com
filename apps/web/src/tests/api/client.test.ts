/**
 * Tests apiFetch — branches retry 401, text response, auth path skip retry.
 */

import { HttpResponse, http } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch } from "@/api/client";
import { onSessionExpired } from "@/lib/sessionExpired";
import { server } from "../msw/server";

describe("apiFetch — branches", () => {
  afterEach(() => server.resetHandlers());

  it("response JSON parse normal", async () => {
    server.use(http.get("*/v1/test/", () => HttpResponse.json({ ok: true })));
    const data = await apiFetch<{ ok: boolean }>("/v1/test/");
    expect(data.ok).toBe(true);
  });

  it("response text/plain → parse comme text", async () => {
    server.use(
      http.get(
        "*/v1/text/",
        () =>
          new HttpResponse("plain text body", {
            status: 200,
            headers: { "Content-Type": "text/plain" },
          }),
      ),
    );
    const data = await apiFetch<string>("/v1/text/");
    expect(data).toBe("plain text body");
  });

  it("response 500 → throw ApiError avec status", async () => {
    server.use(http.get("*/v1/err/", () => HttpResponse.json({ detail: "boom" }, { status: 500 })));
    await expect(apiFetch("/v1/err/")).rejects.toBeInstanceOf(ApiError);
  });

  it("ApiError.status + body accessibles", async () => {
    server.use(http.get("*/v1/err/", () => HttpResponse.json({ detail: "boom" }, { status: 404 })));
    try {
      await apiFetch("/v1/err/");
      expect.fail("should have thrown");
    } catch (e) {
      expect(e).toBeInstanceOf(ApiError);
      const err = e as ApiError;
      expect(err.status).toBe(404);
      expect(err.body).toEqual({ detail: "boom" });
    }
  });

  it("401 sur path /v1/auth/web/ → pas de retry", async () => {
    let calls = 0;
    server.use(
      http.post("*/v1/auth/web/login/", () => {
        calls++;
        return HttpResponse.json({ detail: "bad" }, { status: 401 });
      }),
    );
    await expect(apiFetch("/v1/auth/web/login/", { method: "POST" })).rejects.toThrow();
    expect(calls).toBe(1);
  });

  it("401 + refresh OK → retry une seule fois", async () => {
    let mainCalls = 0;
    let refreshCalls = 0;
    server.use(
      http.get("*/v1/protected/", () => {
        mainCalls++;
        if (mainCalls === 1) {
          return HttpResponse.json({ detail: "expired" }, { status: 401 });
        }
        return HttpResponse.json({ ok: true });
      }),
      http.post("*/v1/auth/web/refresh/", () => {
        refreshCalls++;
        return HttpResponse.json({ access: "new" });
      }),
    );
    const data = await apiFetch<{ ok: boolean }>("/v1/protected/");
    expect(data.ok).toBe(true);
    expect(mainCalls).toBe(2);
    expect(refreshCalls).toBe(1);
  });

  it("401 + refresh fail → throw sans retry", async () => {
    let mainCalls = 0;
    server.use(
      http.get("*/v1/protected/", () => {
        mainCalls++;
        return HttpResponse.json({ detail: "expired" }, { status: 401 });
      }),
      http.post("*/v1/auth/web/refresh/", () =>
        HttpResponse.json({ detail: "expired" }, { status: 401 }),
      ),
    );
    await expect(apiFetch("/v1/protected/")).rejects.toBeInstanceOf(ApiError);
    expect(mainCalls).toBe(1);
  });

  it("401 + refresh fail → émet le signal session expirée (K7)", async () => {
    server.use(
      http.get("*/v1/protected/", () => HttpResponse.json({ detail: "expired" }, { status: 401 })),
      http.post("*/v1/auth/web/refresh/", () =>
        HttpResponse.json({ detail: "expired" }, { status: 401 }),
      ),
    );
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);
    await expect(apiFetch("/v1/protected/")).rejects.toBeInstanceOf(ApiError);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("401 + refresh OK → n'émet PAS le signal session expirée (K7)", async () => {
    let mainCalls = 0;
    server.use(
      http.get("*/v1/protected/", () => {
        mainCalls++;
        if (mainCalls === 1) return HttpResponse.json({ detail: "expired" }, { status: 401 });
        return HttpResponse.json({ ok: true });
      }),
      http.post("*/v1/auth/web/refresh/", () => HttpResponse.json({ access: "new" })),
    );
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);
    await apiFetch("/v1/protected/");
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it("custom headers mergent + pas de Content-Type sur un GET sans body", async () => {
    const received: { headers: Headers | null } = { headers: null };
    server.use(
      http.get("*/v1/h/", ({ request }) => {
        received.headers = request.headers;
        return HttpResponse.json({});
      }),
    );
    await apiFetch("/v1/h/", { headers: { "X-Custom": "yes" } });
    expect(received.headers?.get("x-custom")).toBe("yes");
    // GET sans corps : on n'injecte PAS Content-Type (header trompeur +
    // preflight CORS superflu).
    expect(received.headers?.get("content-type")).toBeNull();
  });

  it("Content-Type: application/json injecté quand un body est présent (POST)", async () => {
    const received: { headers: Headers | null } = { headers: null };
    server.use(
      http.post("*/v1/h/", ({ request }) => {
        received.headers = request.headers;
        return HttpResponse.json({});
      }),
    );
    await apiFetch("/v1/h/", { method: "POST", body: JSON.stringify({ a: 1 }) });
    expect(received.headers?.get("content-type")).toContain("application/json");
  });

  it("refresh concurrent : N requêtes 401 simultanées → UN SEUL POST refresh", async () => {
    // refreshInFlight déduplique les refresh parallèles. Si 3 appels reçoivent
    // tous un 401, un seul POST /v1/auth/web/refresh/ doit partir.
    let mainCalls = 0;
    let refreshCalls = 0;
    server.use(
      http.get("*/v1/concurrent/", () => {
        mainCalls++;
        if (mainCalls <= 3) return HttpResponse.json({ detail: "expired" }, { status: 401 });
        return HttpResponse.json({ ok: true });
      }),
      http.post("*/v1/auth/web/refresh/", () => {
        refreshCalls++;
        return HttpResponse.json({ access: "new" });
      }),
    );
    // Lancer 3 appels en parallèle — tous reçoivent 401, un seul refresh part.
    const results = await Promise.all([
      apiFetch<{ ok: boolean }>("/v1/concurrent/"),
      apiFetch<{ ok: boolean }>("/v1/concurrent/"),
      apiFetch<{ ok: boolean }>("/v1/concurrent/"),
    ]);
    expect(refreshCalls).toBe(1);
    // Toutes les requêtes retried avec succès.
    for (const result of results) {
      expect(result.ok).toBe(true);
    }
  });

  it("une coupure pendant le renouvellement ne signale pas une expiration", async () => {
    server.use(
      http.get("*/v1/guarded/", () => HttpResponse.json({ detail: "expired" }, { status: 401 })),
      http.post("*/v1/auth/web/refresh/", () => HttpResponse.error()),
    );
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);
    try {
      await expect(apiFetch("/v1/guarded/")).rejects.toBeInstanceOf(TypeError);
      expect(listener).not.toHaveBeenCalled();
    } finally {
      unsubscribe();
    }
  });

  it.each([
    429, 503,
  ])("conserve le statut %i du renouvellement sans expirer la session", async (status) => {
    server.use(
      http.get("*/v1/me/", () => HttpResponse.json({}, { status: 401 })),
      http.post("*/v1/auth/web/refresh/", () => HttpResponse.json({}, { status })),
    );
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);
    try {
      await expect(apiFetch("/v1/me/")).rejects.toMatchObject({ status });
      expect(listener).not.toHaveBeenCalled();
    } finally {
      unsubscribe();
    }
  });

  it("retry après refresh préserve method + body + headers de la requête originale", async () => {
    // Vérifie que le retry ne perd pas les données de la requête originale.
    let mainCalls = 0;
    const receivedOnRetry: { method: string; body: string | null; header: string | null } = {
      method: "",
      body: null,
      header: null,
    };
    server.use(
      http.post("*/v1/resource/", async ({ request }) => {
        mainCalls++;
        if (mainCalls === 1) return HttpResponse.json({ detail: "expired" }, { status: 401 });
        receivedOnRetry.method = request.method;
        receivedOnRetry.body = await request.text();
        receivedOnRetry.header = request.headers.get("x-custom");
        return HttpResponse.json({ saved: true });
      }),
      http.post("*/v1/auth/web/refresh/", () => HttpResponse.json({ access: "new" })),
    );
    const payload = JSON.stringify({ name: "test" });
    const result = await apiFetch<{ saved: boolean }>("/v1/resource/", {
      method: "POST",
      body: payload,
      headers: { "X-Custom": "original-header" },
    });
    expect(result.saved).toBe(true);
    expect(receivedOnRetry.method).toBe("POST");
    expect(receivedOnRetry.body).toBe(payload);
    expect(receivedOnRetry.header).toBe("original-header");
  });
});
