import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../queryKeys";
import type {
  AcceptTermsInput,
  DataExport,
  DeleteAccountInput,
  UpdateProfileInput,
  User,
} from "../types";
import type { ApiHooksDeps } from "./deps";

const JSON_HEADERS = { "Content-Type": "application/json" } as const;

/**
 * Hooks « droits RGPD » du compte courant, partagés web + mobile :
 * - `useUpdateProfile` : rectification (art. 16) — PATCH /v1/me/.
 * - `useExportData`    : accès + portabilité (art. 15/20) — GET /v1/me/export/.
 * - `useDeleteAccount` : effacement (art. 17) — DELETE /v1/me/.
 * - `useAcceptTerms`   : preuve de consentement (art. 7) — POST /v1/me/terms-acceptance/.
 *
 * `deleteAccount` passe par l'`AuthAdapter` (purge de session spécifique
 * plateforme) ; les autres sont de simples requêtes authentifiées via `fetcher`.
 */
export function createAccountHooks({ fetcher, auth }: ApiHooksDeps) {
  function useUpdateProfile() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: UpdateProfileInput) =>
        fetcher<User>("/v1/me/", {
          method: "PATCH",
          headers: JSON_HEADERS,
          body: JSON.stringify(input),
        }),
      onSuccess: (user) => {
        qc.setQueryData(queryKeys.me(), user);
      },
    });
  }

  function useExportData() {
    // Mutation (pas query) : action explicite déclenchée par l'utilisateur,
    // sans cache ni refetch-on-focus. Le déclenchement du téléchargement reste
    // côté UI (web : Blob → <a download>) pour rester agnostique plateforme.
    return useMutation({
      mutationFn: () => fetcher<DataExport>("/v1/me/export/"),
    });
  }

  function useDeleteAccount() {
    const qc = useQueryClient();
    return useMutation({
      // Ne jamais rejouer une suppression de compte à la reconnexion.
      networkMode: "always",
      mutationFn: (input: DeleteAccountInput) => auth.deleteAccount(input),
      onSuccess: async () => {
        // Même teardown que useLogout : annuler les queryKeys.me() en vol avant de
        // vider le cache, sinon une réponse tardive re-hydraterait l'auth.
        await qc.cancelQueries({ queryKey: queryKeys.me() });
        qc.removeQueries({ queryKey: queryKeys.me() });
        qc.clear();
      },
    });
  }

  function useAcceptTerms() {
    return useMutation({
      mutationFn: (input: AcceptTermsInput) =>
        fetcher("/v1/me/terms-acceptance/", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify(input),
        }),
    });
  }

  return { useUpdateProfile, useExportData, useDeleteAccount, useAcceptTerms };
}
