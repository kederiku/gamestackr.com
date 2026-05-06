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
});
