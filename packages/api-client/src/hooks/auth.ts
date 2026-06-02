import { STALE_TIMES } from "@gamestackr/constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { LoginInput } from "../types";
import type { ApiHooksDeps } from "./deps";

/** Hooks d'authentification (me / login / logout). */
export function createAuthHooks({ auth }: ApiHooksDeps) {
  function useMe() {
    const enabled = auth.useIsAuthEnabled?.() ?? true;
    return useQuery({
      queryKey: ["me"],
      queryFn: auth.fetchCurrentUser,
      retry: false,
      staleTime: STALE_TIMES.user,
      enabled,
    });
  }

  function useLogin() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: LoginInput) => auth.login(input),
      onSuccess: ({ user }) => {
        qc.setQueryData(["me"], user);
      },
    });
  }

  function useLogout() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: () => auth.logout(),
      onSuccess: async () => {
        // Annule les requêtes ["me"] en vol AVANT le clear : sinon une réponse
        // tardive pourrait re-hydrater le cache après qc.clear() et laisser
        // l'utilisateur visuellement authentifié.
        await qc.cancelQueries({ queryKey: ["me"] });
        qc.removeQueries({ queryKey: ["me"] });
        qc.clear();
      },
    });
  }

  return { useMe, useLogin, useLogout };
}
