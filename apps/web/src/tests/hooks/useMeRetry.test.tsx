/**
 * Test du comportement de retry de `useMe` (`@gamestackr/api-client`).
 *
 * Invariant : un 401 (« non connecté ») ne doit PAS être retried — l'état
 * bascule immédiatement. En revanche une erreur transitoire (500 / réseau)
 * DOIT être retried, sinon `ProtectedRoute` redirige à tort un utilisateur
 * connecté vers /login dès le premier hoquet réseau.
 */

import { ApiError, createApiHooks } from "@gamestackr/api-client";
import { STALE_TIMES } from "@gamestackr/constants";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { createWebQueryClient } from "@/api/queryClient";

function setup(fetchCurrentUser: () => Promise<unknown>) {
  const queryClient = createWebQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: true, retryDelay: 0 } });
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

it.each([
  401, 429,
])("ne relance pas une session %i au montage d'une carte et autorise la relance manuelle", async (status) => {
  const fn = vi.fn().mockRejectedValue(new ApiError("Indisponible", status, {}));
  const { hooks, wrapper } = setup(fn);
  const header = renderHook(() => hooks.useMe(), { wrapper });
  await waitFor(() => expect(header.result.current.isError).toBe(true));
  const first = fn.mock.calls.length;
  const card = renderHook(() => hooks.useMe(), { wrapper });
  expect(card.result.current.isFetching).toBe(false);
  expect(fn).toHaveBeenCalledTimes(first);
  fn.mockResolvedValue({ id: 42 });
  await act(async () => {
    await card.result.current.refetch();
  });
  await waitFor(() => expect(header.result.current.data?.id).toBe(42));
  expect(fn).toHaveBeenCalledTimes(first + 1);
});

it("revérifie une session anonyme lors d’un montage après le délai de fraîcheur", async () => {
  const fn = vi
    .fn()
    .mockRejectedValueOnce(new ApiError("Visiteur", 401, {}))
    .mockResolvedValue({ id: 42 });
  const { hooks, wrapper } = setup(fn);
  const first = renderHook(() => hooks.useMe(), { wrapper });
  await waitFor(() => expect(first.result.current.isError).toBe(true));
  const now = vi.spyOn(Date, "now").mockReturnValue(Date.now() + STALE_TIMES.user + 1);
  try {
    const next = renderHook(() => hooks.useMe(), { wrapper });
    await waitFor(() => expect(next.result.current.data?.id).toBe(42));
  } finally {
    now.mockRestore();
  }
});
