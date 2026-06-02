/**
 * Test du comportement de retry de `useMe` (`@gamestackr/api-client`).
 *
 * Invariant : un 401 (« non connecté ») ne doit PAS être retried — l'état
 * bascule immédiatement. En revanche une erreur transitoire (500 / réseau)
 * DOIT être retried, sinon `ProtectedRoute` redirige à tort un utilisateur
 * connecté vers /login dès le premier hoquet réseau.
 */

import { createApiHooks } from "@gamestackr/api-client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

function setup(fetchCurrentUser: () => Promise<unknown>) {
  const queryClient = new QueryClient({
    // retry: true en défaut → c'est la fonction `retry` du hook qui tranche.
    defaultOptions: { queries: { retry: true, retryDelay: 0 } },
  });
  const auth = { fetchCurrentUser } as never;
  const hooks = createApiHooks({ fetcher: (async () => ({})) as never, auth });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { hooks, wrapper };
}

describe("useMe — politique de retry", () => {
  it("ne retry PAS sur un 401 (non connecté)", async () => {
    const fn = vi.fn(async () => {
      throw { status: 401 };
    });
    const { hooks, wrapper } = setup(fn);
    const { result } = renderHook(() => hooks.useMe(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("retry sur une erreur transitoire (500) jusqu'à 2 fois", async () => {
    const fn = vi.fn(async () => {
      throw { status: 500 };
    });
    const { hooks, wrapper } = setup(fn);
    const { result } = renderHook(() => hooks.useMe(), { wrapper });

    // 1 appel initial + 2 retries = 3 appels au total.
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(fn).toHaveBeenCalledTimes(3);
  });
});
