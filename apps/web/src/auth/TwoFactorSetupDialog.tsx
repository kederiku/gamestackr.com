import { Check, Copy } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "@/api/queries";
import { RecoveryCodesPanel } from "@/auth/RecoveryCodesPanel";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { notify } from "@/lib/toast";
import { useFocusTrap } from "@/lib/useFocusTrap";

interface TwoFactorSetupDialogProps {
  onClose: () => void;
}

/**
 * Modale d'activation 2FA (TOTP) — flux en 3 phases.
 *
 * WHY : active l'authentification à deux facteurs. Phase 1 `setup` :
 *   `useTotpSetup` génère un secret + un QR (data-URL PNG déjà rendu côté
 *   serveur, AUCUNE lib front). Phase 2 `confirm` : l'utilisateur scanne, puis
 *   saisit le premier code TOTP (`useTotpConfirm`). Phase 3 `codes` : les codes
 *   de secours renvoyés sont affichés UNE seule fois (`RecoveryCodesPanel`).
 *   Le secret n'est jamais loggé ni persisté hors du state du composant.
 * STRUCTURE : pattern `ReportDialog` — overlay + dialog centré, ESC ferme,
 *   focus-trap, portal vers `document.body`. À monter conditionnellement
 *   (`open ? <TwoFactorSetupDialog/> : null`).
 * DEPS : `useTotpSetup`, `useTotpConfirm` (invalide le cache `me`), `useFocusTrap`.
 */
export function TwoFactorSetupDialog({ onClose }: TwoFactorSetupDialogProps) {
  const titleId = useId();
  const setup = api.useTotpSetup();
  const confirm = api.useTotpConfirm();

  const [code, setCode] = useState("");
  // Mot de passe collecté à l'étape de confirmation : réauthentification
  // anti-verrouillage (le backend refuse l'activation 2FA sans lui). Vit en
  // state local uniquement — jamais persisté ni loggué, effacé à la fermeture.
  const [password, setPassword] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [secretCopied, setSecretCopied] = useState(false);

  // Démarre le setup une seule fois au montage (génère le secret + le QR).
  // `mutate` est stable (référence TanStack) → safe en dépendance.
  const triggerSetup = setup.mutate;
  useEffect(() => {
    triggerSetup(undefined, {
      onError: (err) => notify.error(err),
    });
  }, [triggerSetup]);

  // Efface le mot de passe puis ferme — garantit qu'il ne survit pas à la
  // modale, quel que soit le chemin de fermeture (ESC, overlay, boutons).
  const close = () => {
    setPassword("");
    onClose();
  };

  // Fermeture bloquée pendant la confirmation en cours.
  const requestClose = () => {
    if (!confirm.isPending) close();
  };
  const dialogRef = useFocusTrap<HTMLDivElement>({ onEscape: requestClose });

  // A11y : au passage à la phase « codes de secours », le bouton « Activer »
  // est démonté et le focus serait perdu — on le pose sur le heading des codes
  // (même pattern que l'état succès de ReportDialog).
  const recoveryHeadingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (recoveryCodes) recoveryHeadingRef.current?.focus();
  }, [recoveryCodes]);

  const handleCopySecret = async () => {
    if (!setup.data) return;
    try {
      await navigator.clipboard.writeText(setup.data.secret);
      setSecretCopied(true);
      setTimeout(() => setSecretCopied(false), 2000);
    } catch {
      // Clipboard indisponible — le secret reste lisible à l'écran.
    }
  };

  const handleConfirm = (e: FormEvent) => {
    e.preventDefault();
    if (code.length !== 6 || !password) return;
    confirm.mutate(
      { code, password },
      {
        onSuccess: (data) => {
          setRecoveryCodes(data.recovery_codes);
          // Le mot de passe n'est plus nécessaire une fois la 2FA activée.
          setPassword("");
          notify.success("Authentification à deux facteurs activée.");
        },
        onError: () => notify.error("Code ou mot de passe invalide. Réessaie."),
      },
    );
  };

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
    >
      <div
        aria-hidden="true"
        onClick={requestClose}
        className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm"
      />
      <div className="relative max-h-full w-full max-w-md overflow-y-auto rounded-card border border-bg-divider bg-bg-elevated p-6 shadow-2xl">
        {recoveryCodes ? (
          // Phase 3 : codes de secours affichés UNE fois.
          <>
            <h2
              ref={recoveryHeadingRef}
              id={titleId}
              tabIndex={-1}
              className="font-display font-semibold text-[18px] text-text outline-none"
            >
              Tes codes de secours
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              La 2FA est active. Sauvegarde ces codes maintenant.
            </p>
            <div className="mt-4">
              <RecoveryCodesPanel codes={recoveryCodes} />
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={close}
                className="inline-flex h-10 items-center justify-center rounded-button bg-accent-to px-4 font-medium text-sm text-white transition-opacity hover:opacity-90"
              >
                J'ai sauvegardé mes codes
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 id={titleId} className="font-display font-semibold text-[18px] text-text">
              Activer la double authentification
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Scanne le QR code avec ton application d'authentification (Google Authenticator,
              Authy…) puis saisis le code à 6 chiffres.
            </p>

            {setup.isPending || !setup.data ? (
              <div className="mt-6 flex justify-center">
                {setup.isError ? (
                  <p role="alert" className="text-red-400 text-sm">
                    Impossible de démarrer l'activation. Ferme et réessaie.
                  </p>
                ) : (
                  <LoadingSpinner size="md" />
                )}
              </div>
            ) : (
              <>
                <div className="mt-5 flex justify-center">
                  <img
                    src={setup.data.qr_png}
                    alt="QR code de configuration 2FA"
                    width={180}
                    height={180}
                    className="rounded-card bg-white p-2"
                  />
                </div>

                <div className="mt-4">
                  <span className="mb-1.5 block font-medium text-sm text-text-muted">
                    Ou saisis cette clé manuellement
                  </span>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 break-all rounded-button bg-bg-card px-3 py-2 font-mono text-sm text-text">
                      {setup.data.secret}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopySecret}
                      aria-label={secretCopied ? "Clé secrète copiée" : "Copier la clé secrète"}
                      className="inline-flex size-10 shrink-0 items-center justify-center rounded-button border border-bg-divider bg-bg-card text-text transition-colors hover:bg-bg-chip"
                    >
                      {secretCopied ? (
                        <Check size={16} strokeWidth={2} className="text-green-400" />
                      ) : (
                        <Copy size={16} strokeWidth={2} />
                      )}
                    </button>
                  </div>
                </div>

                <form onSubmit={handleConfirm} className="mt-5">
                  <label htmlFor="totp-confirm-code" className="block">
                    <span className="mb-1.5 block font-medium text-sm text-text-muted">
                      Code de vérification
                    </span>
                    <input
                      id="totp-confirm-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      maxLength={6}
                      placeholder="123456"
                      className="h-12 w-full rounded-button border border-bg-divider bg-bg-card px-4 text-center text-xl text-text tracking-[0.4em] outline-none placeholder:text-text-dim placeholder:tracking-normal focus:border-accent-to"
                    />
                  </label>

                  <label htmlFor="totp-confirm-password" className="mt-4 block">
                    <span className="mb-1.5 block font-medium text-sm text-text-muted">
                      Mot de passe
                    </span>
                    <input
                      id="totp-confirm-password"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="h-12 w-full rounded-button border border-bg-divider bg-bg-card px-4 text-text outline-none placeholder:text-text-dim focus:border-accent-to"
                    />
                  </label>

                  {confirm.isError ? (
                    <p role="alert" className="mt-2 text-red-400 text-sm">
                      Code ou mot de passe invalide. Réessaie.
                    </p>
                  ) : null}

                  <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={close}
                      disabled={confirm.isPending}
                      className="inline-flex h-10 items-center justify-center rounded-button border border-bg-divider bg-bg-card px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip disabled:opacity-50"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={code.length !== 6 || !password || confirm.isPending}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-button bg-accent-to px-4 font-medium text-sm text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                      {confirm.isPending ? <LoadingSpinner size="sm" /> : null}
                      <span>Activer</span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
