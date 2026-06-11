import { type FormEvent, type ReactNode, useId, useState } from "react";
import { createPortal } from "react-dom";
import { LoadingSpinner } from "@/components/LoadingSpinner";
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
 *   code TOTP avec bascule « utiliser un code de secours ». Le composant
 *   appelant branche la bonne mutation via `onSubmit` et gère son `onSuccess`.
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
          "relative max-h-full w-full max-w-md overflow-y-auto rounded-card border bg-bg-elevated p-6 shadow-2xl",
          destructive ? "border-red-500/30" : "border-bg-divider",
        )}
      >
        <h2 id={titleId} className="font-display font-semibold text-[18px] text-text">
          {title}
        </h2>
        <div id={descId} className="mt-1 text-sm text-text-muted">
          {description}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <label htmlFor="reauth-password" className="block">
            <span className="font-medium text-sm text-text">Mot de passe</span>
            <input
              id="reauth-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-button border border-bg-divider bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent-to"
            />
          </label>

          {useRecovery ? (
            <label htmlFor="reauth-recovery" className="block">
              <span className="font-medium text-sm text-text">Code de secours</span>
              <input
                id="reauth-recovery"
                type="text"
                autoComplete="one-time-code"
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value)}
                placeholder="xxxx-xxxx"
                className="mt-1.5 w-full rounded-button border border-bg-divider bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent-to"
              />
            </label>
          ) : (
            <label htmlFor="reauth-code" className="block">
              <span className="font-medium text-sm text-text">Code de vérification</span>
              <input
                id="reauth-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                maxLength={6}
                placeholder="123456"
                className="mt-1.5 w-full rounded-button border border-bg-divider bg-bg-card px-3 py-2 text-center text-lg text-text tracking-[0.3em] outline-none placeholder:tracking-normal focus:border-accent-to"
              />
            </label>
          )}

          <button
            type="button"
            onClick={() => setUseRecovery((v) => !v)}
            className="text-accent-to text-sm underline-offset-2 hover:underline"
          >
            {useRecovery ? "Utiliser un code de l'application" : "Utiliser un code de secours"}
          </button>

          {isError ? (
            <p role="alert" className="text-red-400 text-sm">
              Vérification échouée. Vérifie tes informations.
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="inline-flex h-10 items-center justify-center rounded-button border border-bg-divider bg-bg-card px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip disabled:opacity-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className={cn(
                "inline-flex h-10 items-center justify-center gap-1.5 rounded-button px-4 font-medium text-sm text-white transition-colors disabled:opacity-50",
                destructive ? "bg-red-500 hover:bg-red-600" : "bg-accent-to hover:opacity-90",
              )}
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
