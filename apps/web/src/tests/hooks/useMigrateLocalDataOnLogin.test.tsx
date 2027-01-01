/**
 * Tests useMigrateLocalDataOnLogin — socle générique de migration
 * localStorage → compte (paramétré par useMigrateLocalFavoritesOnLogin et
 * useMigrateLocalWatchOnLogin). MSW sert `/v1/me/` → user connecté, la
 * mutation est injectée (spy) pour observer payload et callbacks.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMigrateLocalDataOnLogin } from "@/auth/useMigrateLocalDataOnLogin";

const STORAGE_KEY = "gamestackr.test-migrate";

interface Payload {
  id: number;
}

/** Transformation de référence : ne garde que les `{ id: number > 0 }`. */
function toPayload(parsed: unknown[]): Payload[] {
  return parsed.filter(
    (it): it is Payload =>
      typeof it === "object" && it !== null && typeof (it as Payload).id === "number",
  );
}

function makeWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

describe("auth/useMigrateLocalDataOnLogin", () => {
  it("pousse le payload au login puis clear le storage au succès", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 1 }, { id: 2 }]));
    const mutate = vi.fn((_items: Payload[], options: { onSuccess: () => void }) => {
      options.onSuccess();
    });

    renderHook(() => useMigrateLocalDataOnLogin(STORAGE_KEY, toPayload, mutate), {
      wrapper: makeWrapper(),
    });

    // `useMe` (MSW) résout → l'effect pousse le bulk.
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    expect(mutate.mock.calls[0]?.[0]).toEqual([{ id: 1 }, { id: 2 }]);
    // onSuccess → storage vidé (l'API devient la source de vérité).
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("en erreur d'upload, le storage reste intact (pas de perte de données)", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 1 }]));
    // La mutation échoue : onSuccess jamais appelé.
    const mutate = vi.fn();

    renderHook(() => useMigrateLocalDataOnLogin(STORAGE_KEY, toPayload, mutate), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify([{ id: 1 }]));
  });

  it("ne tourne qu'une fois par session (ranRef) même après re-render", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 1 }]));
    const mutate = vi.fn((_items: Payload[], options: { onSuccess: () => void }) => {
      options.onSuccess();
    });

    const { rerender } = renderHook(
      () => useMigrateLocalDataOnLogin(STORAGE_KEY, toPayload, mutate),
      { wrapper: makeWrapper() },
    );
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));

    rerender();
    // Pas de second POST — le run est marqué fait pour la session.
    expect(mutate).toHaveBeenCalledTimes(1);
  });

  it("storage vide → aucune mutation", async () => {
    const mutate = vi.fn();
    const { result } = renderHook(
      () => {
        useMigrateLocalDataOnLogin(STORAGE_KEY, toPayload, mutate);
        return null;
      },
      { wrapper: makeWrapper() },
    );
    // Laisse le temps à `useMe` de résoudre puis vérifie l'absence d'appel.
    await waitFor(() => expect(result.current).toBeNull());
    await new Promise((r) => setTimeout(r, 50));
    expect(mutate).not.toHaveBeenCalled();
  });

  it("payload corrompu (JSON invalide ou non-tableau) → aucune mutation, storage intact", async () => {
    localStorage.setItem(STORAGE_KEY, "{not valid json");
    const mutate = vi.fn();

    renderHook(() => useMigrateLocalDataOnLogin(STORAGE_KEY, toPayload, mutate), {
      wrapper: makeWrapper(),
    });
    await new Promise((r) => setTimeout(r, 50));
    expect(mutate).not.toHaveBeenCalled();
    expect(localStorage.getItem(STORAGE_KEY)).toBe("{not valid json");
  });

  it("toPayload vide (aucun item valide) → aucune mutation", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(["legacy", null]));
    const mutate = vi.fn();

    renderHook(() => useMigrateLocalDataOnLogin(STORAGE_KEY, toPayload, mutate), {
      wrapper: makeWrapper(),
    });
    await new Promise((r) => setTimeout(r, 50));
    expect(mutate).not.toHaveBeenCalled();
  });
});
