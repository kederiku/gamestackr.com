import { queryKeys } from "@gamestackr/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { onSessionExpired } from "@/lib/sessionExpired";
import { notify } from "@/lib/toast";

/**
 * Écoute le signal "session expirée" émis par `apiFetch` et réagit côté UI.
 *
 * WHY : centralise le feedback d'expiration de session (équivalent web du
 *   `SessionExpiredToast` mobile). Sans ça, un refresh raté laissait les
 *   appelants avec un 401 silencieux. On reste minimal : pas de navigation
 *   forcée (l'utilisateur peut continuer à parcourir le catalogue public),
 *   juste un toast + on invalide `useMe` pour que `ProtectedRoute` réévalue
 *   et redirige proprement vers `/login` si l'utilisateur est sur une page
 *   protégée.
 * ANTI FAUX-POSITIF : on n'affiche le toast que si le cache `["me"]` contenait
 *   un utilisateur — donc seulement pour quelqu'un qui ÉTAIT connecté. Un
 *   visiteur anonyme dont un `/v1/me/` public renvoie 401 ne déclenche rien.
 * DEPS : `onSessionExpired` (emitter découplé), `notify` (toast), queryClient.
 */
export function SessionExpiredWatcher() {
  const queryClient = useQueryClient();

  useEffect(() => {
    return onSessionExpired(() => {
      // Pas de session active connue → 401 d'un endpoint public pour un
      // visiteur anonyme : on ignore (aucune session à expirer).
      if (queryClient.getQueryData(queryKeys.me()) == null) return;
      // Une relecture en échec conserve normalement ses anciennes données.
      // Oublier le compte évite à /login de rediriger vers la page privée
      // et rend les signaux simultanés (plusieurs 401) sans effet.
      queryClient.setQueryData(queryKeys.me(), null);
      queryClient.removeQueries({ queryKey: queryKeys.favorites.all() });
      queryClient.removeQueries({ queryKey: queryKeys.watchSessions.all() });
      notify.info("Session expirée, reconnecte-toi.");
      // Le signal peut venir de /me/ lui-même. Ne pas interrompre la réponse
      // en cours, sinon chaque 401 relance une nouvelle vérification.
      void queryClient.invalidateQueries({ queryKey: queryKeys.me() }, { cancelRefetch: false });
    });
  }, [queryClient]);

  return null;
}
