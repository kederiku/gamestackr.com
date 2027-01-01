import { type FormEvent, type ReactNode, useId, useState } from "react";
import { createPortal } from "react-dom";
import { AuthCodeField } from "@/auth/AuthOtpInput";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { TextField } from "@/components/TextField";
import { cn } from "@/lib/cn";
import { useFocusTrap } from "@/lib/useFocusTrap";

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
  isError: boolean;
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
  isError,
  onSubmit,
  onClose,
}: TwoFactorReauthDialogProps) {
  const titleId = useId();
  const descId = useId();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);

  const requestClose = () => {
    if (!isPending) onClose();
  };
  const dialogRef = useFocusTrap<HTMLDivElement>({ onEscape: requestClose });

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

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
    >
      <div
        aria-hidden="true"
        onClick={requestClose}
        className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm"
      />
      <div
        className={cn(
          "relative max-h-full w-full max-w-md overflow-y-auto rounded-card border bg-bg-elevated p-4 shadow-popover sm:p-6",
          destructive ? "border-red-500/30" : "border-bg-divider",
        )}
      >
        <h2 id={titleId} className="font-semibold text-xl text-text">
          {title}
        </h2>
        <div id={descId} className="mt-1 text-sm text-text-muted">
          {description}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <TextField
            label="Mot de passe"
            id="reauth-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />

          {useRecovery ? (
            <TextField
              label="Code de secours"
              id="reauth-recovery"
              type="text"
              autoComplete="one-time-code"
              value={recoveryCode}
              onChange={(e) => setRecoveryCode(e.target.value)}
              placeholder="xxxx-xxxx"
              className="text-center font-mono tracking-widest"
            />
          ) : (
            <AuthCodeField value={code} onChange={setCode} />
          )}

          <button
            type="button"
            onClick={() => setUseRecovery((v) => !v)}
            className="min-h-11 text-accent text-sm underline-offset-2 hover:underline"
          >
            {useRecovery ? "Utiliser un code de l'application" : "Utiliser un code de secours"}
          </button>

          {isError ? (
            <p role="alert" className="text-sm text-status-error">
              Vérification échouée. Vérifie tes informations.
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:flex-wrap sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="action-secondary"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className={
                destructive
                  ? "action-secondary bg-red-700 text-white hover:bg-red-800"
                  : "action-primary"
              }
            >
              {isPending ? <LoadingSpinner size="sm" /> : null}
              <span>{confirmLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
