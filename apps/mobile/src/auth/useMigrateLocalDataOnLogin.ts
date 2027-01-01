import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef } from "react";
import { useAuthStore } from "./store";

/** Une tentative par collection et par montage. La garde précède la lecture
 * asynchrone. En cas d'échec, les données restent disponibles au prochain démarrage. */
export function useMigrateLocalDataOnLogin<T>(
  storageKey: string,
  toPayload: (entries: unknown[]) => T[],
  mutate: (items: T[], options: { onSuccess: () => void }) => void,
  clearLocal: () => void,
): void {
  const isAuthenticated = useAuthStore((s) => s.status === "authenticated");
  const ran = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || ran.current) return;
    ran.current = true;

    async function migrate() {
      let entries: unknown;
      try {
        const raw = await AsyncStorage.getItem(storageKey);
        if (!raw) return;
        entries = JSON.parse(raw);
      } catch {
        return;
      }
      if (!Array.isArray(entries)) return;
      const items = toPayload(entries);
      if (items.length) mutate(items, { onSuccess: clearLocal });
    }

    void migrate();
  }, [isAuthenticated, storageKey, toPayload, mutate, clearLocal]);
}
