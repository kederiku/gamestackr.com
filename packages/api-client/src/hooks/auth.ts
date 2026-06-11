import { STALE_TIMES } from "@gamestackr/constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../queryKeys";
import type {
  LoginInput,
  PasswordResetConfirmInput,
  PasswordResetRequestInput,
  RegisterInput,
  ResendVerificationInput,
  TwoFactorLoginInput,
  VerifyEmailInput,
} from "../types";
import type { ApiHooksDeps } from "./deps";

const JSON_HEADERS = { "Content-Type": "application/json" } as const;

/** Hooks d'authentification (me / login / logout / register / vérification e-mail). */
export function createAuthHooks({ auth, fetcher }: ApiHooksDeps) {
  function useMe() {
    const enabled = auth.useIsAuthEnabled?.() ?? true;
    return useQuery({
      queryKey: queryKeys.me(),
      queryFn: auth.fetchCurrentUser,
      // Un 401 = « non connecté » : inutile de retry (l'état doit basculer
      // immédiatement). Mais une erreur transitoire (500 / timeout réseau) ne
      // doit PAS faire croire à une déconnexion → on retry jusqu'à 2 fois.
      retry: (failureCount, error) =>
        (error as { status?: number })?.status !== 401 && failureCount < 2,
      staleTime: STALE_TIMES.user,
      enabled,
    });
  }

  function useLogin() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: LoginInput) => auth.login(input),
      onSuccess: (result) => {
        // 2FA requise → on n'écrit RIEN dans le cache (aucune session établie) ;
        // l'UI bascule sur l'étape code avec le pendingToken. Le cache `me`
        // n'est peuplé que sur `authenticated`.
        if (result.status === "authenticated") {
          qc.setQueryData(queryKeys.me(), result.user);
        }
      },
    });
  }

  function useCompleteTwoFactorLogin() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: TwoFactorLoginInput) => auth.completeTwoFactorLogin(input),
      onSuccess: (user) => {
        qc.setQueryData(queryKeys.me(), user);
      },
    });
  }

  function useLogout() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: () => auth.logout(),
      onSuccess: async () => {
        // Annule les requêtes queryKeys.me() en vol AVANT le clear : sinon une réponse
        // tardive pourrait re-hydrater le cache après qc.clear() et laisser
        // l'utilisateur visuellement authentifié.
        await qc.cancelQueries({ queryKey: queryKeys.me() });
        qc.removeQueries({ queryKey: queryKeys.me() });
        qc.clear();
      },
    });
  }

  function useRegister() {
    // PAS d'auto-login : le compte est créé inactif, l'utilisateur doit vérifier
    // son e-mail (double opt-in) avant de pouvoir se connecter. L'UI affiche un
    // écran « vérifie tes e-mails » au succès.
    return useMutation({
      mutationFn: (input: RegisterInput) => auth.register(input),
    });
  }

  function useVerifyEmail() {
    // Vérification par CODE (remplace le token de lien) : { email, code }.
    return useMutation({
      mutationFn: (input: VerifyEmailInput) =>
        fetcher("/v1/auth/verify-email/confirm/", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify(input),
        }),
    });
  }

  function useRequestEmailCode() {
    // Demande/renvoi d'un code de vérification (anti-énumération côté serveur).
    return useMutation({
      mutationFn: (input: ResendVerificationInput) =>
        fetcher("/v1/auth/verify-email/request/", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify(input),
        }),
    });
  }

  function useResendVerification() {
    return useMutation({
      mutationFn: (input: ResendVerificationInput) =>
        fetcher("/v1/auth/resend-verification/", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify(input),
        }),
    });
  }

  function useRequestPasswordReset() {
    return useMutation({
      mutationFn: (input: PasswordResetRequestInput) =>
        fetcher("/v1/auth/password/reset/request/", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify(input),
        }),
    });
  }

  function useConfirmPasswordReset() {
    return useMutation({
      mutationFn: (input: PasswordResetConfirmInput) =>
        fetcher("/v1/auth/password/reset/confirm/", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify(input),
        }),
    });
  }

  return {
    useMe,
    useLogin,
    useCompleteTwoFactorLogin,
    useLogout,
    useRegister,
    useVerifyEmail,
    useRequestEmailCode,
    useResendVerification,
    useRequestPasswordReset,
    useConfirmPasswordReset,
  };
}
