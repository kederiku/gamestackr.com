/**
 * Tests SessionExpiredWatcher (K7) — réaction au signal "session expirée".
 *
 * - utilisateur connecté (`["me"]` peuplé) → toast + invalidation `["me"]`.
 * - visiteur anonyme (`["me"]` vide) → aucun bruit (pas de faux positif sur
 *   les 401 d'endpoints publics).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SessionExpiredWatcher } from "@/components/SessionExpiredWatcher";
import { emitSessionExpired } from "@/lib/sessionExpired";

const notifyInfo = vi.fn();
vi.mock("@/lib/toast", () => ({
  notify: { info: (msg: string) => notifyInfo(msg) },
}));

function renderWatcher(seedUser: unknown) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  if (seedUser !== undefined) {
    queryClient.setQueryData(["me"], seedUser);
  }
  const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
  render(
    <QueryClientProvider client={queryClient}>
      <SessionExpiredWatcher />
    </QueryClientProvider>,
  );
  return { invalidateSpy };
}

describe("SessionExpiredWatcher (K7)", () => {
  afterEach(() => {
    notifyInfo.mockClear();
  });

  it("utilisateur connecté → toast info + invalidation de ['me']", () => {
    const { invalidateSpy } = renderWatcher({ id: 1, username: "neo" });
    emitSessionExpired();
    expect(notifyInfo).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["me"] });
  });

  it("visiteur anonyme (['me'] vide) → aucun toast ni invalidation", () => {
    const { invalidateSpy } = renderWatcher(undefined);
    emitSessionExpired();
    expect(notifyInfo).not.toHaveBeenCalled();
    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
