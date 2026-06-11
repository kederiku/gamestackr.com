import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../queryKeys";
import type {
  PasswordChangeInput,
  TwoFactorCodeInput,
  TwoFactorDisableInput,
  TwoFactorSetup,
  User,
} from "../types";
import type { ApiHooksDeps } from "./deps";

const JSON_HEADERS = { "Content-Type": "application/json" } as const;

/**
 * Hooks de gestion de la sécurité du compte connecté, partagés web + mobile :
 * changement de mot de passe et 2FA TOTP (setup / confirmation / désactivation /
 * régénération des codes de secours).
 *
 * Les mutations qui changent le statut 2FA invalident `queryKeys.me()` :
 * `User.two_factor_enabled` est servi par `GET /v1/me/`, donc l'UI reflète
 * l'état réel sans champ dupliqué côté client.
 */
export function createSecurityHooks({ fetcher }: ApiHooksDeps) {
  function useChangePassword() {
    return useMutation({
      mutationFn: (input: PasswordChangeInput) =>
        fetcher<{ user: User }>("/v1/auth/password/change/", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify(input),
        }),
    });
  }

  function useTotpSetup() {
    // Mutation (pas query) : action explicite déclenchée par l'utilisateur,
    // génère un nouveau secret à chaque appel — surtout pas de cache.
    return useMutation({
      mutationFn: () =>
        fetcher<TwoFactorSetup>("/v1/auth/2fa/setup/", { method: "POST", headers: JSON_HEADERS }),
    });
  }

  function useTotpConfirm() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: TwoFactorCodeInput) =>
        fetcher<{ recovery_codes: string[] }>("/v1/auth/2fa/confirm/", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify(input),
        }),
      onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.me() }),
    });
  }

  function useTotpDisable() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: TwoFactorDisableInput) =>
        fetcher("/v1/auth/2fa/disable/", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify(input),
        }),
      onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.me() }),
    });
  }

  function useRegenerateRecoveryCodes() {
    return useMutation({
      mutationFn: (input: TwoFactorDisableInput) =>
        fetcher<{ recovery_codes: string[] }>("/v1/auth/2fa/recovery-codes/regenerate/", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify(input),
        }),
    });
  }

  return {
    useChangePassword,
    useTotpSetup,
    useTotpConfirm,
    useTotpDisable,
    useRegenerateRecoveryCodes,
  };
}
