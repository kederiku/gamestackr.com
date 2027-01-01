import { useEffect, useRef } from "react";
import { api } from "@/api/queries";

/** Une tentative par collection et par montage. Un échec du serveur laisse
 * le lot intact pour la prochaine connexion. Le navigateur peut interdire
 * l'accès au stockage même lorsque la session est valide. */
export function useMigrateLocalDataOnLogin<T>(
  storageKey: string,
  toPayload: (entries: unknown[]) => T[],
  mutate: (items: T[], options: { onSuccess: () => void }) => void,
): void {
  const { data: user } = api.useMe();
  const ran = useRef(false);

  useEffect(() => {
    if (!user || ran.current || typeof window === "undefined") return;
    ran.current = true;

    let entries: unknown;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return;
      entries = JSON.parse(raw);
    } catch {
      return;
    }
    if (!Array.isArray(entries)) return;
    const items = toPayload(entries);
    if (!items.length) return;

    mutate(items, {
      onSuccess: () => {
        try {
          window.localStorage.removeItem(storageKey);
        } catch {
          // L'import a réussi, même si le navigateur refuse l'effacement.
        }
      },
    });
  }, [user, storageKey, toPayload, mutate]);
}
