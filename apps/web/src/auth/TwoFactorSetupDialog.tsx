import { Check, Copy } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "@/api/queries";
import { AuthOtpInput } from "@/auth/AuthOtpInput";
import { RecoveryCodesPanel } from "@/auth/RecoveryCodesPanel";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { ICON_SIZE } from "@/lib/icons";
import { notify } from "@/lib/toast";
import { useFocusTrap } from "@/lib/useFocusTrap";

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
 * DEPS : `useTotpSetup`, `useTotpConfirm` (invalide le cache `me`), `useFocusTrap`.
 */
export function TwoFactorSetupDialog({ onClose }: TwoFactorSetupDialogProps) {
  const titleId = useId();
  const setup = api.useTotpSetup();
  const confirm = api.useTotpConfirm();

  const [phase, setPhase] = useState<Phase>("qr");
  const [code, setCode] = useState("");
  // Mot de passe collecté à la phase confirm : réauthentification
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

  // Chaque changement d'étape démonte le bouton qui avait le focus.
  const cancelRef = useRef<HTMLButtonElement>(null);
  const recoveryHeadingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (phase === "qr") cancelRef.current?.focus();
    if (phase === "codes") recoveryHeadingRef.current?.focus();
  }, [phase]);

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
          setPassword("");
          setPhase("codes");
          notify.success("Authentification à deux facteurs activée.");
        },
        onError: () => notify.error("Code ou mot de passe invalide. Réessaie."),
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
        {/* En-tête avec indicateur de phase */}
        <div className="mb-4 flex items-center justify-between">
          <p className="eyebrow">Activation 2FA &nbsp;·&nbsp; Étape {phaseLabel[phase]}</p>
        </div>

        {phase === "codes" && recoveryCodes ? (
          // Phase 3 : codes de secours affichés UNE fois.
          <>
            <h2
              ref={recoveryHeadingRef}
              id={titleId}
              tabIndex={-1}
              className="font-display font-semibold text-lg text-text outline-none"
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
              <button
                type="button"
                onClick={close}
                className="inline-flex h-10 items-center justify-center rounded-button bg-accent-to px-4 font-medium text-sm text-white transition-opacity hover:opacity-90"
              >
                Fermer — codes sauvegardés
              </button>
            </div>
          </>
        ) : phase === "confirm" ? (
          // Phase 2 : saisie du code TOTP + mot de passe.
          <>
            <h2 id={titleId} className="font-display font-semibold text-lg text-text">
              Confirmer l'activation
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Saisis le code affiché dans ton application d'authentification et ton mot de passe.
            </p>

            {/* Pré-avertissement discret sur les codes à venir */}
            <div className="mt-4 rounded-card border border-warning/20 bg-warning/[0.04] px-3 py-2 text-sm text-text-muted">
              Des codes de secours vous seront remis à l'étape suivante — préparez un endroit sûr
              pour les noter.
            </div>

            <form onSubmit={handleConfirm} className="mt-5 space-y-4">
              <label htmlFor="totp-confirm-code" className="block">
                <span className="mb-1.5 block font-medium text-sm text-text-muted">
                  Code de vérification
                </span>
                <AuthOtpInput id="totp-confirm-code" value={code} onChange={setCode} autoFocus />
              </label>

              <label htmlFor="totp-confirm-password" className="block">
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
                  className="h-12 w-full rounded-card border border-bg-divider bg-bg-card px-4 text-base text-text outline-none placeholder:text-text-dim focus:border-accent-to"
                />
              </label>

              {confirm.isError ? (
                <p role="alert" className="text-sm text-status-error">
                  Code ou mot de passe invalide. Réessaie.
                </p>
              ) : null}

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setPhase("qr")}
                  disabled={confirm.isPending}
                  className="inline-flex h-10 items-center justify-center rounded-button border border-bg-divider bg-bg-card px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip disabled:opacity-50"
                >
                  Retour
                </button>
                <button
                  type="submit"
                  disabled={code.length !== 6 || !password || confirm.isPending}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-button bg-accent-to px-4 font-medium text-sm text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {confirm.isPending ? <LoadingSpinner size="sm" /> : null}
                  <span>Activer la 2FA</span>
                </button>
              </div>
            </form>
          </>
        ) : (
          // Phase 1 : QR code + secret copiable + instruction de scan.
          <>
            <h2 id={titleId} className="font-display font-semibold text-lg text-text">
              Scanner le QR code
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Ouvre ton application d'authentification (Google Authenticator, Authy…) et scanne ce
              QR code pour configurer la 2FA.
            </p>

            {setup.isPending || !setup.data ? (
              <div className="mt-6 flex justify-center">
                {setup.isError ? (
                  <p role="alert" className="text-sm text-status-error">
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
                        <Check
                          size={ICON_SIZE.md}
                          strokeWidth={2}
                          className="text-status-success"
                        />
                      ) : (
                        <Copy size={ICON_SIZE.md} strokeWidth={2} />
                      )}
                    </button>
                  </div>
                </div>
              </>
            )}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                ref={cancelRef}
                type="button"
                onClick={close}
                className="inline-flex h-10 items-center justify-center rounded-button border border-bg-divider bg-bg-card px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip"
              >
                Annuler
              </button>
              {setup.data ? (
                <button
                  type="button"
                  onClick={() => setPhase("confirm")}
                  className="inline-flex h-10 items-center justify-center rounded-button bg-accent-to px-4 font-medium text-sm text-white transition-opacity hover:opacity-90"
                >
                  J'ai scanné, continuer
                </button>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
