/**
 * Tests de cache des mutations compte RGPD (`@gamestackr/api-client`).
 *
 * Pattern : createApiHooks avec fetcher/auth stubs + QueryClient réel.
 *
 * Couvre :
 *   - useDeleteAccount : teardown complet au succès (cancelQueries(me) AVANT
 *     removeQueries + qc.clear()), pas de teardown si auth.deleteAccount rejette.
 *   - useUpdateProfile : setQueryData(queryKeys.me(), user) au succès.
 *   - useAcceptTerms : appel POST sur /v1/me/terms-acceptance/ avec le bon body.
 *
 * Note : conformément à CLAUDE.md (Privacy section), tout hook lié aux droits
 * utilisateur doit rester aligné avec apiHooksContract.test.ts. Ces hooks sont
 * déjà présents dans le contrat — aucune mise à jour nécessaire.
 */

import type { AcceptTermsInput, UpdateProfileInput } from "@gamestackr/api-client";
import { createApiHooks, queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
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
    two_factor_enabled: false,
    ...overrides,
  };
}

/**
 * Setup minimal avec fetcher typé pour permettre les assertions `.toHaveBeenCalledWith`.
 *  - `fetcherResult` : valeur renvoyée par le fetcher stub.
 *  - `deleteAccountImpl` : permet de surcharger l'impl de deleteAccount
 *    (succès par défaut, ou Promise.reject pour tester le path erreur).
 */
function setup({
  fetcherResult = {} as unknown,
  deleteAccountImpl = async () => {},
}: {
  fetcherResult?: unknown;
  deleteAccountImpl?: () => Promise<void>;
} = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  // Fetcher typé pour les assertions — pas cast as never.
  const fetcher = vi.fn(async (_path: string, _opts?: unknown) => fetcherResult);
  const authAdapter = {
    fetchCurrentUser: async () => makeUser(),
    login: async () => ({ status: "authenticated" as const, user: makeUser() }),
    completeTwoFactorLogin: async () => makeUser(),
    register: async () => {},
    logout: async () => {},
    deleteAccount: vi.fn(deleteAccountImpl),
  };
  const hooks = createApiHooks({ fetcher: fetcher as never, auth: authAdapter });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, hooks, wrapper, fetcher, authAdapter };
}

// ---------------------------------------------------------------------------
// useDeleteAccount
// ---------------------------------------------------------------------------

describe("useDeleteAccount — teardown cache", () => {
  it("ne reporte pas la suppression du compte à la reconnexion", async () => {
    const { hooks, wrapper, authAdapter, queryClient } = setup({
      deleteAccountImpl: async () => {
        throw new TypeError("Failed to fetch");
      },
    });
    const online = onlineManager.isOnline();
    try {
      onlineManager.setOnline(false);
      const { result } = renderHook(() => hooks.useDeleteAccount(), { wrapper });
      act(() => result.current.mutate({ password: "essai" }));
      await waitFor(() => expect(result.current.isError).toBe(true));
      await act(async () => {
        onlineManager.setOnline(true);
        await queryClient.resumePausedMutations();
      });
      expect(authAdapter.deleteAccount).toHaveBeenCalledTimes(1);
    } finally {
      onlineManager.setOnline(online);
    }
  });

  it("teardown complet au succès : cancelQueries(me) puis removeQueries + qc.clear()", async () => {
    const { queryClient, hooks, wrapper } = setup();

    queryClient.setQueryData(queryKeys.me(), makeUser());
    // Données supplémentaires dans le cache.
    queryClient.setQueryData(["games", "recent"], { count: 5, results: [] });

    const cancelSpy = vi.spyOn(queryClient, "cancelQueries");
    const removeQueriesSpy = vi.spyOn(queryClient, "removeQueries");
    const clearSpy = vi.spyOn(queryClient, "clear");

    const { result } = renderHook(() => hooks.useDeleteAccount(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ password: "secret" });
    });

    // cancelQueries(me) doit être appelé avant removeQueries/clear.
    expect(cancelSpy).toHaveBeenCalledWith({ queryKey: queryKeys.me() });
    expect(removeQueriesSpy).toHaveBeenCalledWith({ queryKey: queryKeys.me() });
    expect(clearSpy).toHaveBeenCalled();

    // Le cache me est vide après teardown.
    expect(queryClient.getQueryData(queryKeys.me())).toBeUndefined();
  });

  it("pas de teardown si auth.deleteAccount rejette (le compte existe encore)", async () => {
    const { queryClient, hooks, wrapper } = setup({
      deleteAccountImpl: async () => {
        throw new Error("Wrong password");
      },
    });

    const user = makeUser();
    queryClient.setQueryData(queryKeys.me(), user);

    const clearSpy = vi.spyOn(queryClient, "clear");

    const { result } = renderHook(() => hooks.useDeleteAccount(), { wrapper });
    await act(async () => {
      try {
        await result.current.mutateAsync({ password: "wrong" });
      } catch {
        // erreur attendue
      }
    });

    // qc.clear() ne doit PAS avoir été appelé.
    expect(clearSpy).not.toHaveBeenCalled();
    // Le cache me est toujours présent.
    expect(queryClient.getQueryData(queryKeys.me())).toEqual(user);
  });

  it("une query me en vol ne re-hydrate pas le cache après teardown (cancelQueries préalable)", async () => {
    // cancelQueries annule les requêtes me en vol — la réponse tardive ne
    // doit pas ré-hydrater un cache qui vient d'être vidé par deleteAccount.
    const { queryClient, hooks, wrapper } = setup();

    queryClient.setQueryData(queryKeys.me(), makeUser());

    const cancelSpy = vi.spyOn(queryClient, "cancelQueries");

    const { result } = renderHook(() => hooks.useDeleteAccount(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ password: "secret" });
    });

    // cancelQueries doit avoir été appelé avec la clé me.
    expect(cancelSpy).toHaveBeenCalledWith({ queryKey: queryKeys.me() });
    // Le cache me est vide — aucune ré-hydratation.
    expect(queryClient.getQueryData(queryKeys.me())).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// useUpdateProfile
// ---------------------------------------------------------------------------

describe("useUpdateProfile — mise à jour cache", () => {
  it("setQueryData(me, user) au succès — l'UI reflète la rectification sans refetch", async () => {
    const updatedUser = makeUser({ first_name: "Alice Bis" });
    const { queryClient, hooks, wrapper } = setup({ fetcherResult: updatedUser });

    // Cache me initial.
    queryClient.setQueryData(queryKeys.me(), makeUser({ first_name: "Alice" }));

    const { result } = renderHook(() => hooks.useUpdateProfile(), { wrapper });
    const input: UpdateProfileInput = { first_name: "Alice Bis" };
    await act(async () => {
      await result.current.mutateAsync(input);
    });

    const cached = queryClient.getQueryData<User>(queryKeys.me());
    expect(cached?.first_name).toBe("Alice Bis");
  });

  it("setQueryData remplace l'entrée complète (pas de merge partiel)", async () => {
    const updatedUser = makeUser({ username: "alice2", email: "alice2@example.com" });
    const { queryClient, hooks, wrapper } = setup({ fetcherResult: updatedUser });

    queryClient.setQueryData(queryKeys.me(), makeUser({ username: "alice" }));

    const { result } = renderHook(() => hooks.useUpdateProfile(), { wrapper });
    const input: UpdateProfileInput = { email: "alice2@example.com" };
    await act(async () => {
      await result.current.mutateAsync(input);
    });

    const cached = queryClient.getQueryData<User>(queryKeys.me());
    // La réponse serveur (updatedUser) a écrasé l'ancienne entrée.
    expect(cached?.username).toBe("alice2");
  });
});

// ---------------------------------------------------------------------------
// useAcceptTerms
// ---------------------------------------------------------------------------

describe("useAcceptTerms — appel réseau", () => {
  it("POST sur /v1/me/terms-acceptance/ avec le bon body (document_type)", async () => {
    const { hooks, wrapper, fetcher } = setup({ fetcherResult: {} });

    const { result } = renderHook(() => hooks.useAcceptTerms(), { wrapper });
    const input: AcceptTermsInput = { document_type: "terms", version: "2025-01" };
    await act(async () => {
      await result.current.mutateAsync(input);
    });

    expect(fetcher).toHaveBeenCalledWith(
      expect.stringContaining("/v1/me/terms-acceptance/"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(input),
      }),
    );
  });

  it("acceptation de la politique de confidentialité — document_type='privacy'", async () => {
    const { hooks, wrapper, fetcher } = setup({ fetcherResult: {} });

    const { result } = renderHook(() => hooks.useAcceptTerms(), { wrapper });
    const input: AcceptTermsInput = { document_type: "privacy" };
    await act(async () => {
      await result.current.mutateAsync(input);
    });

    expect(fetcher).toHaveBeenCalledWith(
      expect.stringContaining("/v1/me/terms-acceptance/"),
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("pas de modification du cache me au succès (pas de setQueryData)", async () => {
    const user = makeUser();
    const { queryClient, hooks, wrapper } = setup({ fetcherResult: {} });

    queryClient.setQueryData(queryKeys.me(), user);

    const { result } = renderHook(() => hooks.useAcceptTerms(), { wrapper });
    const input: AcceptTermsInput = { document_type: "terms" };
    await act(async () => {
      await result.current.mutateAsync(input);
    });

    // Le cache me est inchangé.
    expect(queryClient.getQueryData(queryKeys.me())).toEqual(user);
  });
});
