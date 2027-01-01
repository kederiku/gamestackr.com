import {
  type ContinueWatchingApi,
  useContinueWatchingList,
  useLocalWatchList,
} from "@gamestackr/api-client";
import { useEffect } from "react";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";
import { useLocalContinueWatchingStore } from "./localContinueWatching";

export type { ContinueWatchingApi, ContinueWatchingEntry } from "@gamestackr/api-client";

export function useLocalContinueWatching(): ContinueWatchingApi {
  const items = useLocalContinueWatchingStore((s) => s.items);
  const hydrated = useLocalContinueWatchingStore((s) => s.hydrated);
  const setItems = useLocalContinueWatchingStore((s) => s.setItems);
  const hydrate = useLocalContinueWatchingStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return useLocalWatchList(items, setItems, !hydrated);
}

export function useContinueWatching(): ContinueWatchingApi {
  const connected = useAuthStore((s) => s.status === "authenticated");
  const local = useLocalContinueWatching();
  return useContinueWatchingList(api, connected, local);
}
