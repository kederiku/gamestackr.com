/** Tests du flow apiFetch côté mobile : injection du Bearer, retry sur 401
 *  via refresh, fallback markSessionExpired si le refresh est rejeté.
 *
 *  On mocke globalThis.fetch pour piloter les réponses. Le mock SecureStore
 *  vit dans jest.setup.ts (Map en mémoire). Les tokens sont écrits/lus via
 *  l'API publique storage.ts → on garde le test agnostique de l'impl. */

import * as SecureStore from "expo-secure-store";
import { ApiError, apiFetch } from "@/api/client";
import { setTokens } from "@/auth/storage";
import { useAuthStore } from "@/auth/store";

const mockedSecureStore = SecureStore as jest.Mocked<typeof SecureStore>;
function resetSecureStore() {
  const map = new Map<string, string>();
  mockedSecureStore.getItemAsync.mockImplementation(async (k) => map.get(k) ?? null);
  mockedSecureStore.setItemAsync.mockImplementation(async (k, v) => {
    map.set(k, v);
  });
  mockedSecureStore.deleteItemAsync.mockImplementation(async (k) => {
    map.delete(k);
  });
}

const mockedFetch = jest.fn();
global.fetch = mockedFetch as unknown as typeof fetch;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  resetSecureStore();
  mockedFetch.mockReset();
  useAuthStore.setState({ status: "authenticated", user: null, sessionExpired: false });
});

describe("apiFetch", () => {
  it("injecte le Bearer token quand auth=true (default) et un access existe", async () => {
    await setTokens("my-access", "my-refresh");
    mockedFetch.mockResolvedValueOnce(jsonResponse({ ok: 1 }));

    await apiFetch("/v1/me/");

    const [, init] = mockedFetch.mock.calls[0] ?? [];
    expect(init.headers.Authorization).toBe("Bearer my-access");
  });

  it("ne pose PAS de Content-Type sur un GET sans body", async () => {
    mockedFetch.mockResolvedValueOnce(jsonResponse({ ok: 1 }));
    await apiFetch("/v1/games/", { auth: false });
    const [, init] = mockedFetch.mock.calls[0] ?? [];
    expect(init.headers["Content-Type"]).toBeUndefined();
  });

  it("pose Content-Type: application/json sur une requête avec body", async () => {
    mockedFetch.mockResolvedValueOnce(jsonResponse({ ok: 1 }));
    await apiFetch("/v1/me/watch-sessions/", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ video_id: 1, progress_seconds: 20 }),
    });
    const [, init] = mockedFetch.mock.calls[0] ?? [];
    expect(init.headers["Content-Type"]).toBe("application/json");
  });

  it("n'écrase pas un Content-Type custom fourni par l'appelant", async () => {
    mockedFetch.mockResolvedValueOnce(jsonResponse({ ok: 1 }));
    await apiFetch("/v1/upload/", {
      method: "POST",
      auth: false,
      headers: { "Content-Type": "text/plain" },
      body: "raw",
    });
    const [, init] = mockedFetch.mock.calls[0] ?? [];
    expect(init.headers["Content-Type"]).toBe("text/plain");
  });

  it("ne pose pas d'Authorization si auth=false", async () => {
    await setTokens("my-access", "my-refresh");
    mockedFetch.mockResolvedValueOnce(jsonResponse({ ok: 1 }));

    await apiFetch("/v1/auth/token/", { method: "POST", auth: false });

    const [, init] = mockedFetch.mock.calls[0] ?? [];
    expect(init.headers.Authorization).toBeUndefined();
  });

  it("retry une seule fois après un 401 + refresh OK, et la 2e requête utilise le nouveau token", async () => {
    await setTokens("expired-access", "valid-refresh");

    mockedFetch
      .mockResolvedValueOnce(jsonResponse({ detail: "expired" }, 401)) // 1er appel
      .mockResolvedValueOnce(jsonResponse({ access: "new-access" })) // refresh
      .mockResolvedValueOnce(jsonResponse({ ok: 1 })); // retry

    const result = await apiFetch<{ ok: number }>("/v1/me/");
    expect(result.ok).toBe(1);
    expect(mockedFetch).toHaveBeenCalledTimes(3);
    // 3e appel = retry avec le nouveau token
    const lastInit = mockedFetch.mock.calls[2]?.[1];
    expect(lastInit.headers.Authorization).toBe("Bearer new-access");
  });

  it("bascule sessionExpired si le refresh est rejeté", async () => {
    await setTokens("expired-access", "dead-refresh");

    mockedFetch
      .mockResolvedValueOnce(jsonResponse({ detail: "expired" }, 401))
      .mockResolvedValueOnce(jsonResponse({ detail: "invalid refresh" }, 401));

    await expect(apiFetch("/v1/me/")).rejects.toBeInstanceOf(ApiError);
    expect(useAuthStore.getState().sessionExpired).toBe(true);
    expect(useAuthStore.getState().status).toBe("unauthenticated");
  });

  it("ne retry pas si _retried=true (évite les boucles)", async () => {
    await setTokens("a", "r");
    mockedFetch.mockResolvedValueOnce(jsonResponse({ detail: "still 401" }, 401));

    // _retried=true simule le 2e appel (déjà retenté). Doit throw direct.
    // biome-ignore lint/suspicious/noExplicitAny: l'option _retried est interne mais accessible
    await expect(apiFetch("/v1/me/", { _retried: true } as any)).rejects.toBeInstanceOf(ApiError);
    expect(mockedFetch).toHaveBeenCalledTimes(1); // pas de tentative de refresh
  });

  it("throw une ApiError avec le statut quand la réponse est non-OK", async () => {
    mockedFetch.mockResolvedValueOnce(jsonResponse({ detail: "not found" }, 404));
    await expect(apiFetch("/v1/games/x/", { auth: false })).rejects.toMatchObject({
      status: 404,
    });
  });

  it("abort la requête et throw une ApiError 'Timeout' si fetch dépasse timeoutMs", async () => {
    jest.useFakeTimers();
    // Mock fetch qui résout via le signal AbortController : on simule un fetch
    // natif qui supporte AbortSignal — le rejet AbortError vient du signal.
    mockedFetch.mockImplementation((_url: string, init: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      });
    });

    const promise = apiFetch("/v1/games/", { auth: false, timeoutMs: 100 });

    // Avance le timer pour déclencher l'abort.
    jest.advanceTimersByTime(150);

    await expect(promise).rejects.toMatchObject({
      name: "ApiError",
      status: 0,
      message: expect.stringContaining("Timeout"),
    });

    jest.useRealTimers();
  });

  it("respecte un signal externe (RQ cancel) sans le ré-emballer en Timeout", async () => {
    const externalController = new AbortController();
    mockedFetch.mockImplementation((_url: string, init: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      });
    });

    const promise = apiFetch("/v1/games/", {
      auth: false,
      timeoutMs: 60_000,
      signal: externalController.signal,
    });

    // Abort externe (ex: navigation away) avant le timeout.
    externalController.abort();

    // Doit propager AbortError natif (pas notre ApiError Timeout).
    await expect(promise).rejects.toMatchObject({ name: "AbortError" });
  });
});
