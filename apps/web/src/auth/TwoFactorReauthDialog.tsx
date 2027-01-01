import { type FormEvent, type ReactNode, useId, useState } from "react";
import { ApiError } from "@/api/client";
import { AuthCodeField } from "@/auth/AuthOtpInput";
import { authRequestError } from "@/auth/authErrors";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { DialogSurface } from "@/components/DialogSurface";
import { PasswordField, TextField } from "@/components/TextField";

/** Charge de réauthentification 2FA : mot de passe + (code TOTP OU code de secours). */
export interface TwoFactorReauthInput {
  password: string;
  code?: string;
  recovery_code?: string;
}

interface TwoFactorReauthDialogProps {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  /** Style rouge (désactivation). */
  destructive?: boolean;
  isPending: boolean;
  error: Error | null;
  clearError: () => void;
  onSubmit: (input: TwoFactorReauthInput) => void;
  onClose: () => void;
}

/**
 * Modale de réauthentification 2FA — mutualisée entre désactivation et
 * régénération des codes de secours (même contrat `{ password, code?,
 * recovery_code? }`).
 *
 * WHY : les deux actions sensibles 2FA exigent une preuve d'identité (mot de
 *   passe + un second facteur). On factorise l'UI : champ mot de passe + champ
 *   code TOTP (AuthOtpInput unifié) avec bascule « utiliser un code de secours ».
 *   Le composant appelant branche la bonne mutation via `onSubmit`.
 * STRUCTURE : pattern `ReportDialog`/`ConfirmDialog` — overlay, focus-trap, ESC,
 *   portal `document.body`. À monter conditionnellement.
 */
export function TwoFactorReauthDialog({
  title,
  description,
  confirmLabel,
  destructive = false,
  isPending,
  error,
  clearError,
  onSubmit,
  onClose,
}: TwoFactorReauthDialogProps) {
  const titleId = useId();
  const descId = useId();
  const errorId = useId();
  const rejected = error instanceof ApiError && error.status === 400;
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);

  const requestClose = () => {
    if (isPending) return;
    clearError();
    onClose();
  };

  const secondFactorOk = useRecovery ? recoveryCode.trim().length > 0 : code.length === 6;
  const canSubmit = password.length > 0 && secondFactorOk && !isPending;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit({
      password,
      ...(useRecovery ? { recovery_code: recoveryCode.trim() } : { code }),
    });
  };

  return (
    <DialogSurface
      titleId={titleId}
      onDismiss={requestClose}
      descriptionId={descId}
      destructive={destructive}
    >
      <h2 id={titleId} className="font-semibold text-xl text-text">
        {title}
      </h2>
      <div id={descId} className="mt-1 text-sm text-text-muted">
        {description}
      </div>

      <form
        onSubmit={handleSubmit}
        onChange={error ? clearError : undefined}
        className="mt-4 space-y-4"
      >
        <PasswordField
          label="Mot de passe"
          id="reauth-password"
          autoComplete="current-password"
          value={password}
          readOnly={isPending}
          aria-invalid={rejected}
          aria-describedby={rejected ? errorId : undefined}
          onChange={(e) => setPassword(e.target.value)}
        />

        {useRecovery ? (
          <TextField
            label="Code de secours"
            id="reauth-recovery"
            type="text"
            autoComplete="one-time-code"
            value={recoveryCode}
            readOnly={isPending}
            aria-invalid={rejected}
            aria-describedby={rejected ? errorId : undefined}
            onChange={(e) => setRecoveryCode(e.target.value)}
            placeholder="xxxx-xxxx"
            className="text-center font-mono tracking-widest"
          />
        ) : (
          <AuthCodeField
            value={code}
            onChange={setCode}
            readOnly={isPending}
            hasError={rejected}
            aria-describedby={rejected ? errorId : undefined}
          />
        )}

        <button
          type="button"
          disabled={isPending}
          onClick={() => {
            if (error) clearError();
            setUseRecovery((v) => !v);
          }}
          className="min-h-11 text-accent text-sm underline-offset-2 hover:underline"
        >
          {useRecovery ? "Utiliser un code de l'application" : "Utiliser un code de secours"}
        </button>

        {error ? (
          <AuthAlert id={errorId}>
            {rejected
              ? "Vérification échouée. Vérifie ton mot de passe et ton code."
              : authRequestError(error, "Vérification impossible. Réessaie dans un instant.")}
          </AuthAlert>
        ) : null}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:flex-wrap sm:justify-end">
          <button
            type="button"
            onClick={requestClose}
            disabled={isPending}
            className="action-secondary"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            aria-label={isPending ? confirmLabel : undefined}
            aria-busy={isPending || undefined}
            className={destructive ? "action-danger" : "action-primary"}
          >
            {isPending ? "Vérification…" : confirmLabel}
          </button>
        </div>
      </form>
    </DialogSurface>
  );
}
