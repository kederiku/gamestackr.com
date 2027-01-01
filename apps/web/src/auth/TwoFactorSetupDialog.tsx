import { Check, Copy } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { ApiError } from "@/api/client";
import { api } from "@/api/queries";
import { AuthCodeField } from "@/auth/AuthOtpInput";
import { authRequestError } from "@/auth/authErrors";
import { RecoveryCodesPanel } from "@/auth/RecoveryCodesPanel";
import { useCopySecret } from "@/auth/useCopySecret";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { DialogSurface } from "@/components/DialogSurface";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { PrimaryButton } from "@/components/PrimaryButton";
import { PasswordField } from "@/components/TextField";
import { ICON_SIZE } from "@/lib/icons";

interface TwoFactorSetupDialogProps {
  onClose: () => void;
}

type Phase = "qr" | "confirm" | "codes";

/**
 * Modale d'activation 2FA (TOTP) — flux en 3 phases.
 *
 * WHY : active l'authentification à deux facteurs. Phase 'qr' :
 *   `useTotpSetup` génère un secret + un QR (data-URL PNG déjà rendu côté
 *   serveur, AUCUNE lib front) — l'utilisateur scanne et clique "J'ai scanné".
 *   Phase 'confirm' : saisie du premier code TOTP + mot de passe
 *   (réauthentification anti-verrouillage). Phase 'codes' : les codes de
 *   secours renvoyés sont affichés UNE seule fois (`RecoveryCodesPanel`).
 *   Scinder en 3 phases distinctes (vs. la phase 1+2 fusionnée précédente)
 *   réduit la densité et guide pas-à-pas sans scroll sur mobile.
 * STRUCTURE : pattern `ReportDialog` — overlay + dialog centré, ESC ferme,
 *   focus-trap, portal vers `document.body`. À monter conditionnellement
 *   (`open ? <TwoFactorSetupDialog/> : null`).
 * DEPS : `useTotpSetup`, `useTotpConfirm` (invalide le cache `me`), `DialogSurface`.
 */
export function TwoFactorSetupDialog({ onClose }: TwoFactorSetupDialogProps) {
  const titleId = useId();
  const errorId = useId();
  const setup = api.useTotpSetup();
  const confirm = api.useTotpConfirm();
  const rejected = confirm.error instanceof ApiError && confirm.error.status === 400;
  const alreadyEnabled = setup.error instanceof ApiError && setup.error.status === 409;

  const [phase, setPhase] = useState<Phase>("qr");
  const [code, setCode] = useState("");
  // Mot de passe collecté à la phase confirm : réauthentification
  // anti-verrouillage (le backend refuse l'activation 2FA sans lui). Vit en
  // state local uniquement — jamais persisté ni loggué, effacé à la fermeture.
  const [password, setPassword] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const { copy, copied, failed } = useCopySecret();

  // En StrictMode React démonte immédiatement le premier effet. Attendre la fin
  // du montage évite de générer deux clés ou de perdre l'observateur de la requête.
  const triggerSetup = setup.mutate;
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) triggerSetup();
    });
    return () => {
      active = false;
    };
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

  // Chaque changement d'étape démonte le bouton qui avait le focus.
  const cancelRef = useRef<HTMLButtonElement>(null);
  const recoveryHeadingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (phase === "qr") cancelRef.current?.focus();
    if (phase === "codes") recoveryHeadingRef.current?.focus();
  }, [phase]);

  const handleConfirm = (e: FormEvent) => {
    e.preventDefault();
    if (code.length !== 6 || !password || confirm.isPending) return;
    confirm.mutate(
      { code, password },
      {
        onSuccess: (data) => {
          setRecoveryCodes(data.recovery_codes);
          setPassword("");
          setPhase("codes");
        },
      },
    );
  };

  const handleDownloadCodes = () => {
    if (!recoveryCodes) return;
    const blob = new Blob([recoveryCodes.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gamestackr-codes-de-secours.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Indicateur d'étape — affiché dans le header du dialog.
  const phaseLabel: Record<Phase, string> = {
    qr: "1 / 3",
    confirm: "2 / 3",
    codes: "3 / 3",
  };

  return (
    <DialogSurface titleId={titleId} onDismiss={requestClose}>
      {/* En-tête avec indicateur de phase */}
      <div className="mb-4 flex items-center justify-between">
        <p className="font-medium text-sm text-text-muted">
          Activation 2FA &nbsp;·&nbsp; Étape {phaseLabel[phase]}
        </p>
      </div>

      {phase === "codes" && recoveryCodes ? (
        // Phase 3 : codes de secours affichés UNE fois.
        <>
          <h2
            ref={recoveryHeadingRef}
            id={titleId}
            tabIndex={-1}
            className="font-semibold text-xl text-text outline-none"
          >
            Tes codes de secours
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            La 2FA est active. Sauvegarde ces codes maintenant — ils ne seront plus affichés.
          </p>
          <div className="mt-4">
            <RecoveryCodesPanel codes={recoveryCodes} onDownload={handleDownloadCodes} />
          </div>
          <div className="mt-6 flex justify-end">
            <button type="button" onClick={close} className="action-primary">
              Fermer — codes sauvegardés
            </button>
          </div>
        </>
      ) : phase === "confirm" ? (
        // Phase 2 : saisie du code TOTP + mot de passe.
        <>
          <h2 id={titleId} className="font-semibold text-xl text-text">
            Confirmer l'activation
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Saisis le code affiché dans ton application d'authentification et ton mot de passe.
          </p>

          {/* Pré-avertissement discret sur les codes à venir */}
          <div className="mt-4 rounded-card border border-warning/20 bg-warning/[0.04] px-3 py-2 text-sm text-text-muted">
            Tu recevras des codes de secours à l'étape suivante. Prépare un endroit sûr pour les
            conserver.
          </div>

          <form
            onSubmit={handleConfirm}
            onChange={confirm.isError ? confirm.reset : undefined}
            className="mt-5 space-y-4"
          >
            <AuthCodeField
              value={code}
              onChange={setCode}
              autoFocus
              readOnly={confirm.isPending}
              hasError={rejected}
              aria-describedby={rejected ? errorId : undefined}
            />

            <PasswordField
              label="Mot de passe"
              id="totp-confirm-password"
              autoComplete="current-password"
              value={password}
              readOnly={confirm.isPending}
              aria-invalid={rejected}
              aria-describedby={rejected ? errorId : undefined}
              onChange={(e) => setPassword(e.target.value)}
            />

            {confirm.isError ? (
              <AuthAlert id={errorId}>
                {rejected
                  ? "Code ou mot de passe invalide. Réessaie."
                  : authRequestError(
                      confirm.error,
                      "Activation impossible. Réessaie dans un instant.",
                    )}
              </AuthAlert>
            ) : null}

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:flex-wrap sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  confirm.reset();
                  setPhase("qr");
                }}
                disabled={confirm.isPending}
                className="action-secondary"
              >
                Retour
              </button>
              <PrimaryButton
                type="submit"
                disabled={code.length !== 6 || !password}
                loading={confirm.isPending}
                label="Activer la 2FA"
                loadingLabel="Activation…"
                className="sm:w-auto"
              />
            </div>
          </form>
        </>
      ) : (
        // Phase 1 : QR code + secret copiable + instruction de scan.
        <>
          <h2 id={titleId} className="font-semibold text-xl text-text">
            Scanner le QR code
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Ouvre ton application d'authentification (Google Authenticator, Authy…) et scanne ce QR
            code pour configurer la 2FA.
          </p>

          {setup.isError ? (
            <AuthAlert>
              {alreadyEnabled
                ? "La double authentification est déjà active."
                : authRequestError(
                    setup.error,
                    "Impossible de préparer le QR code. Réessaie dans un instant.",
                  )}
            </AuthAlert>
          ) : !setup.data ? (
            <div className="mt-5 flex min-h-44 flex-col items-center justify-center gap-3 text-sm text-text-muted">
              <LoadingSpinner size="md" label="Préparation du QR code" />
              <span aria-hidden="true">Préparation du QR code…</span>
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
                    onClick={() => copy(setup.data.secret)}
                    aria-label={copied ? "Clé secrète copiée" : "Copier la clé secrète"}
                    className="action-icon"
                  >
                    {copied ? (
                      <Check size={ICON_SIZE.md} strokeWidth={2} className="text-status-success" />
                    ) : (
                      <Copy size={ICON_SIZE.md} strokeWidth={2} />
                    )}
                  </button>
                </div>
                {failed ? (
                  <p role="alert" className="mt-2 text-sm text-status-error">
                    Copie impossible. Sélectionne la clé pour la copier manuellement.
                  </p>
                ) : null}
                <span role="status" className="sr-only">
                  {copied ? "Clé secrète copiée" : ""}
                </span>
              </div>
            </>
          )}

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <button ref={cancelRef} type="button" onClick={close} className="action-secondary">
              Annuler
            </button>
            {setup.isError && !alreadyEnabled ? (
              <button
                type="button"
                onClick={() => {
                  cancelRef.current?.focus();
                  triggerSetup();
                }}
                className="action-primary"
              >
                Réessayer
              </button>
            ) : null}
            {setup.data ? (
              <button type="button" onClick={() => setPhase("confirm")} className="action-primary">
                J'ai scanné, continuer
              </button>
            ) : null}
          </div>
        </>
      )}
    </DialogSurface>
  );
}
