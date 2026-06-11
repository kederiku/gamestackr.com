/**
 * Tests de cache des mutations d'authentification (`@gamestackr/api-client`).
 *
 * Pattern : createApiHooks avec AuthAdapter stub + QueryClient réel.
 *
 * Couvre :
 *   - useLogin avec status='2fa_required' → RIEN dans queryKeys.me() (aucune
 *     session établie — ne pas afficher un utilisateur connecté avant la 2FA).
 *   - useLogin avec status='authenticated' → me() peuplé avec result.user.
 *   - useCompleteTwoFactorLogin → setQueryData(me, user) au succès.
 */

import { createApiHooks, queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

type User = components["schemas"]["User"];

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 1,
    username: "alice",
    email: "alice@example.com",
    first_name: "Alice",
    last_name: "",
    date_joined: "2025-01-01T00:00:00Z",
    is_staff: false,
    two_factor_enabled: true,
    ...overrides,
  };
}

/**
 * Crée un AuthAdapter stub paramétrable par l'impl de `login`.
 */
const defaultCompleteTwoFactor = async () => makeUser();

function makeAuthAdapter({
  loginImpl,
  completeTwoFactorLoginImpl,
}: {
  loginImpl: () => Promise<
    { status: "authenticated"; user: User } | { status: "2fa_required"; pendingToken: string }
  >;
  completeTwoFactorLoginImpl?: () => Promise<User>;
}) {
  return {
    fetchCurrentUser: async () => makeUser(),
    login: vi.fn(loginImpl),
    completeTwoFactorLogin: vi.fn(completeTwoFactorLoginImpl ?? defaultCompleteTwoFactor),
    register: async () => makeUser(),
    logout: async () => {},
    deleteAccount: async () => {},
  };
}

function setup(authAdapter: ReturnType<typeof makeAuthAdapter>) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const fetcher = vi.fn(async () => ({})) as never;
  const hooks = createApiHooks({ fetcher, auth: authAdapter });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, hooks, wrapper };
}

// ---------------------------------------------------------------------------
// useLogin
// ---------------------------------------------------------------------------

describe("useLogin — gestion cache selon result.status", () => {
  it("status='2fa_required' : RIEN dans queryKeys.me() (aucune session établie)", async () => {
    const auth = makeAuthAdapter({
      loginImpl: async () => ({
        status: "2fa_required" as const,
        pendingToken: "pending-token-abc",
      }),
    });
    const { queryClient, hooks, wrapper } = setup(auth);

    const { result } = renderHook(() => hooks.useLogin(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ username: "alice", password: "secret" });
    });

    // Aucune donnée me() ne doit avoir été écrite.
    expect(queryClient.getQueryData(queryKeys.me())).toBeUndefined();
  });

  it("status='2fa_required' : la mutation renvoie bien le pendingToken", async () => {
    const auth = makeAuthAdapter({
      loginImpl: async () => ({
        status: "2fa_required" as const,
        pendingToken: "tok-xyz",
      }),
    });
    const { hooks, wrapper } = setup(auth);

    const { result } = renderHook(() => hooks.useLogin(), { wrapper });
    let loginResult: { status: string; pendingToken?: string } | undefined;
    await act(async () => {
      loginResult = await result.current.mutateAsync({ username: "alice", password: "secret" });
    });

    expect(loginResult?.status).toBe("2fa_required");
    expect((loginResult as { pendingToken: string })?.pendingToken).toBe("tok-xyz");
  });

  it("status='authenticated' : me() peuplé avec result.user", async () => {
    const user = makeUser({ username: "bob" });
    const auth = makeAuthAdapter({
      loginImpl: async () => ({ status: "authenticated" as const, user }),
    });
    const { queryClient, hooks, wrapper } = setup(auth);

    const { result } = renderHook(() => hooks.useLogin(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ username: "bob", password: "secret" });
    });

    const cached = queryClient.getQueryData<User>(queryKeys.me());
    expect(cached?.username).toBe("bob");
    expect(cached).toEqual(user);
  });

  it("status='authenticated' : me() non écrit si l'user renvoyé est différent", async () => {
    // Vérifie que c'est bien `result.user` (la réponse serveur) qui est utilisé,
    // pas un objet arbitraire.
    const serverUser = makeUser({ id: 42, username: "carol" });
    const auth = makeAuthAdapter({
      loginImpl: async () => ({ status: "authenticated" as const, user: serverUser }),
    });
    const { queryClient, hooks, wrapper } = setup(auth);

    const { result } = renderHook(() => hooks.useLogin(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ username: "carol", password: "secret" });
    });

    const cached = queryClient.getQueryData<User>(queryKeys.me());
    expect(cached?.id).toBe(42);
  });
});

// ---------------------------------------------------------------------------
// useCompleteTwoFactorLogin
// ---------------------------------------------------------------------------

describe("useCompleteTwoFactorLogin — mise à jour cache", () => {
  it("setQueryData(me, user) au succès — session établie après code TOTP", async () => {
    const user = makeUser({ username: "alice", two_factor_enabled: true });
    const auth = makeAuthAdapter({
      loginImpl: async () => ({ status: "2fa_required" as const, pendingToken: "tok" }),
      completeTwoFactorLoginImpl: async () => user,
    });
    const { queryClient, hooks, wrapper } = setup(auth);

    // Avant la complétion 2FA, me() est vide.
    expect(queryClient.getQueryData(queryKeys.me())).toBeUndefined();

    const { result } = renderHook(() => hooks.useCompleteTwoFactorLogin(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ pendingToken: "tok", code: "123456" });
    });

    const cached = queryClient.getQueryData<User>(queryKeys.me());
    expect(cached).toEqual(user);
  });

  it("setQueryData remplace l'entrée me() complète avec l'objet user renvoyé", async () => {
    const user = makeUser({ id: 99, username: "dave" });
    const auth = makeAuthAdapter({
      loginImpl: async () => ({ status: "2fa_required" as const, pendingToken: "tok" }),
      completeTwoFactorLoginImpl: async () => user,
    });
    const { queryClient, hooks, wrapper } = setup(auth);

    // Scénario hypothétique : me() pré-rempli avec un autre user (ex. refresh rapide).
    queryClient.setQueryData(queryKeys.me(), makeUser({ id: 1, username: "old" }));

    const { result } = renderHook(() => hooks.useCompleteTwoFactorLogin(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ pendingToken: "tok", code: "654321" });
    });

    const cached = queryClient.getQueryData<User>(queryKeys.me());
    expect(cached?.id).toBe(99);
    expect(cached?.username).toBe("dave");
  });

  it("pas de setQueryData si completeTwoFactorLogin rejette", async () => {
    const auth = makeAuthAdapter({
      loginImpl: async () => ({ status: "2fa_required" as const, pendingToken: "tok" }),
      completeTwoFactorLoginImpl: async () => {
        throw new Error("Invalid TOTP code");
      },
    });
    const { queryClient, hooks, wrapper } = setup(auth);

    const { result } = renderHook(() => hooks.useCompleteTwoFactorLogin(), { wrapper });
    await act(async () => {
      try {
        await result.current.mutateAsync({ pendingToken: "tok", code: "000000" });
      } catch {
        // erreur attendue
      }
    });

    // me() doit rester vide.
    expect(queryClient.getQueryData(queryKeys.me())).toBeUndefined();
  });
});
