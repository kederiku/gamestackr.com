import { queryKeys } from "@gamestackr/api-client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { expect, it, vi } from "vitest";
import { api } from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { notify } from "@/lib/toast";
import { useEpisodePlayback } from "@/watch/useEpisodePlayback";
import { server } from "../msw/server";

vi.mock("@/lib/toast", () => ({ notify: { error: vi.fn() } }));

it("évite les écritures locales tant que la session est incertaine et reprend après vérification", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  server.use(
    http.get("*/v1/me/", async () => {
      await pending;
      return HttpResponse.error();
    }),
  );
  const { result } = renderHook(
    () => {
      const playlist = api.usePlaylist(1);
      const session = api.useMe();
      const playback = useEpisodePlayback(playlist.data, "abc123", vi.fn());
      return { session, playback };
    },
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  await waitFor(() => expect(result.current.playback.currentVideo).toBeDefined());
  act(() => result.current.playback.playerProps.onProgress(15));
  expect(localStorage.getItem(STORAGE_KEYS.continueWatching)).toBeNull();
  finish();
  await waitFor(() => expect(result.current.session.isError).toBe(true));
  act(() => {
    result.current.playback.playerProps.onProgress(30);
    result.current.playback.playerProps.onProgress(45);
  });
  expect(localStorage.getItem(STORAGE_KEYS.continueWatching)).toBeNull();
  expect(notify.error).toHaveBeenCalledOnce();
  server.use(http.get("*/v1/me/", () => HttpResponse.json({}, { status: 401 })));
  await act(() => client.invalidateQueries({ queryKey: queryKeys.me() }));
  await waitFor(() => expect(result.current.session.error).toMatchObject({ status: 401 }));
  act(() => result.current.playback.playerProps.onProgress(60));
  expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.continueWatching) ?? "[]")).toMatchObject([
    { youtubeId: "abc123", progressSeconds: 60 },
  ]);
});
