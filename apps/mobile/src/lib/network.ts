import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import { onlineManager } from "@tanstack/react-query";

/**
 * Branche TanStack Query sur l'état réseau natif.
 *
 * Sans ce hook, RQ retente des requêtes alors qu'on est offline (skeletons
 * infinis), ne resume pas les queries au retour du réseau, et ne marque
 * jamais les mutations comme "paused". Avec, RQ devient réseau-aware
 * automatiquement (queue les mutations offline, refetch au retour).
 *
 * À appeler une seule fois au boot (root layout). `setEventListener` gère
 * son propre cleanup en interne quand il est ré-appelé (au prochain reload
 * du module ou Fast Refresh) ; le noop retourné s'aligne sur le pattern
 * useEffect côté caller.
 */
export function setupOnlineManager(): () => void {
  onlineManager.setEventListener((setOnline) => {
    return NetInfo.addEventListener((state: NetInfoState) => {
      // isInternetReachable peut être null pendant l'init : on retombe sur
      // isConnected (présence d'une interface réseau) pour ne pas marquer
      // l'app offline pendant la première seconde. False (pas de wifi/4G)
      // est strict, on respecte.
      const reachable = state.isInternetReachable ?? state.isConnected ?? true;
      setOnline(reachable);
    });
  });
  return () => undefined;
}
