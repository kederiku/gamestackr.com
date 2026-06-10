import { useEffect, useRef } from "react";
import { api } from "@/api/queries";

/**
 * Socle générique de migration localStorage → compte au login — partagé par
 * `useMigrateLocalFavoritesOnLogin` et `useMigrateLocalWatchOnLogin`.
 *
 * WHY : un visiteur qui crée un compte attend de retrouver ses données
 *   accumulées en anonyme (favoris, progression de lecture). Les deux hooks
 *   dupliquaient la même machine à ~90 % (observation `api.useMe()`, garde
 *   1 run/session via `ranRef`, parse défensif, bulk POST, clear du storage
 *   au succès) — seuls la clé, la transformation et la mutation divergent.
 * STRUCTURE :
 *   - Observe `api.useMe().data` (transition undefined → User).
 *   - Lit `localStorage[storageKey]`, parse défensif (toute donnée invalide
 *     marque le run comme fait — pas de retry sur un payload corrompu).
 *   - `toPayload(parsed)` extrait les items à pousser ; `[]` = rien à migrer.
 *   - `mutate(items, ...)` : bulk POST. Au succès : clear du storage (l'API
 *     devient la source de vérité). En erreur : storage intact, pas de
 *     retry dans la session (`ranRef` reste true) — nouvelle tentative au
 *     prochain montage de l'app (refresh / réouverture d'onglet).
 * CONTRAT : `toPayload` doit être STABLE (fonction module-level) et `mutate`
 *   doit être la fonction `.mutate` destructurée (stable dans TanStack Query
 *   v5) — pas l'objet mutation entier (nouvelle référence à chaque render →
 *   re-runs inutiles de l'effect).
 */
export function useMigrateLocalDataOnLogin<TItem>(
  storageKey: string,
  toPayload: (parsed: unknown[]) => TItem[],
  mutate: (items: TItem[], options: { onSuccess: () => void }) => void,
): void {
  const me = api.useMe();
  const ranRef = useRef(false);

  useEffect(() => {
    if (!me.data) return;
    if (ranRef.current) return;
    if (typeof window === "undefined") return;

    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      ranRef.current = true;
      return;
    }

    let parsed: unknown[];
    try {
      const p = JSON.parse(raw) as unknown;
      if (!Array.isArray(p)) {
        ranRef.current = true;
        return;
      }
      parsed = p;
    } catch {
      ranRef.current = true;
      return;
    }

    const items = toPayload(parsed);
    if (items.length === 0) {
      ranRef.current = true;
      return;
    }

    ranRef.current = true;
    mutate(items, {
      onSuccess: () => {
        // Source de vérité = backend désormais — on vide le storage local
        // pour éviter une double-source qui divergerait.
        window.localStorage.removeItem(storageKey);
      },
      // onError implicite : storage intact (pas de perte de données),
      // pas de retry dans la session courante.
    });
  }, [me.data, storageKey, toPayload, mutate]);
}
