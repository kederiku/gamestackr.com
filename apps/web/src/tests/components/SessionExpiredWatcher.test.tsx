/**
 * Tests SessionExpiredWatcher (K7) — réaction au signal "session expirée".
 *
 * - utilisateur connecté (`["me"]` peuplé) → toast + invalidation `["me"]`.
 * - visiteur anonyme (`["me"]` vide) → aucun bruit (pas de faux positif sur
 *   les 401 d'endpoints publics).
 */

import { queryKeys } from "@gamestackr/api-client";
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
  return { invalidateSpy, queryClient };
}

describe("SessionExpiredWatcher (K7)", () => {
  afterEach(() => {
    notifyInfo.mockClear();
  });

  it("efface une fois les données privées et conserve les queries publiques", () => {
    const { invalidateSpy, queryClient } = renderWatcher({ id: 1, username: "neo" });
    queryClient.setQueryData(queryKeys.favorites.list(), { count: 1 });
    queryClient.setQueryData(queryKeys.watchSessions.history(true), { pages: [] });
    queryClient.setQueryData(queryKeys.games.recent(), ["Game"]);
    emitSessionExpired();
    emitSessionExpired();
    expect(notifyInfo).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(queryKeys.me())).toBeFalsy();
    expect(queryClient.getQueryData(queryKeys.favorites.list())).toBeUndefined();
    expect(queryClient.getQueryData(queryKeys.watchSessions.history(true))).toBeUndefined();
    expect(queryClient.getQueryData(queryKeys.games.recent())).toEqual(["Game"]);
  });

  it("visiteur anonyme (['me'] vide) → aucun toast ni invalidation", () => {
    const { invalidateSpy } = renderWatcher(undefined);
    emitSessionExpired();
    expect(notifyInfo).not.toHaveBeenCalled();
    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
