import { ShieldCheck, ShieldOff } from "lucide-react";
import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "@/api/queries";
import { RecoveryCodesPanel } from "@/auth/RecoveryCodesPanel";
import { TwoFactorReauthDialog, type TwoFactorReauthInput } from "@/auth/TwoFactorReauthDialog";
import { TwoFactorSetupDialog } from "@/auth/TwoFactorSetupDialog";
import { ICON_SIZE } from "@/lib/icons";
import { notify } from "@/lib/toast";
import { useFocusTrap } from "@/lib/useFocusTrap";

interface TwoFactorSectionProps {
  /** Source de vérité de l'état 2FA — `User.two_factor_enabled` (cache `me`). */
  enabled: boolean;
}

/**
 * Dialogue minimal affichant les codes régénérés — portal modal pour forcer
 * l'attention de l'utilisateur sur le fait que ces codes remplacent les anciens
 * et ne seront plus affichés. Même pattern que TwoFactorSetupDialog phase 3.
 */
function RegeneratedCodesDialog({ codes, onClose }: { codes: string[]; onClose: () => void }) {
  const titleId = useId();
  const dialogRef = useFocusTrap<HTMLDivElement>({ onEscape: onClose });

  const handleDownload = () => {
    const blob = new Blob([codes.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gamestackr-codes-de-secours.txt";
    a.click();
    URL.revokeObjectURL(url);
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
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm"
      />
      <div className="relative max-h-full w-full max-w-md overflow-y-auto rounded-card border border-bg-divider bg-bg-elevated p-6 shadow-2xl">
        <h2
          id={titleId}
          tabIndex={-1}
          className="font-display font-semibold text-lg text-text outline-none"
        >
          Nouveaux codes de secours
        </h2>
        <p className="mt-1 text-sm text-text-muted">
          Ces codes remplacent les anciens qui sont maintenant invalides. Sauvegarde-les maintenant
          — ils ne seront plus affichés.
        </p>
        <div className="mt-4">
          <RecoveryCodesPanel codes={codes} onDownload={handleDownload} />
        </div>
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center justify-center rounded-button bg-accent-to px-4 font-medium text-sm text-white transition-opacity hover:opacity-90"
          >
            Fermer — codes sauvegardés
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Bloc 2FA de la section sécurité — pilote l'état activé / désactivé.
 *
 * WHY : `me.two_factor_enabled` est la SEULE source de vérité (servie par
 *   `GET /v1/me/`, invalidée par les mutations 2FA). Pas de champ dupliqué
 *   côté client. Selon l'état :
 *   - désactivé → bouton « Activer » ouvre `TwoFactorSetupDialog` (QR + code) ;
 *   - activé → état + bouton « Régénérer » + bouton « Désactiver » (réauth).
 * STRUCTURE : 3 dialogues conditionnels (setup / disable / regenerate). Les
 *   codes régénérés apparaissent dans `RegeneratedCodesDialog` (portal modal)
 *   plutôt qu'en inline, pour forcer l'attention de l'utilisateur sur la
 *   nécessité de les sauvegarder immédiatement.
 */
export function TwoFactorSection({ enabled }: TwoFactorSectionProps) {
  const [setupOpen, setSetupOpen] = useState(false);
  const [disableOpen, setDisableOpen] = useState(false);
  const [regenOpen, setRegenOpen] = useState(false);
  const [regeneratedCodes, setRegeneratedCodes] = useState<string[] | null>(null);

  const disable2fa = api.useTotpDisable();
  const regenerate = api.useRegenerateRecoveryCodes();

  const handleDisable = (input: TwoFactorReauthInput) => {
    disable2fa.mutate(input, {
      onSuccess: () => {
        notify.success("Double authentification désactivée.");
        setDisableOpen(false);
      },
      onError: (err) => notify.error(err),
    });
  };

  const handleRegenerate = (input: TwoFactorReauthInput) => {
    regenerate.mutate(input, {
      onSuccess: (data) => {
        setRegeneratedCodes(data.recovery_codes);
        setRegenOpen(false);
        notify.success("Nouveaux codes de secours générés.");
      },
      onError: (err) => notify.error(err),
    });
  };

  // La confirmation recharge le profil avant d'afficher les codes à usage unique.
  // Garder le dialogue monté jusqu'à sa fermeture, même si la 2FA est déjà active.
  if (!enabled || setupOpen) {
    return (
      <div className="mt-4">
        <p className="text-sm text-text-muted">
          La double authentification (2FA) ajoute une étape de vérification à la connexion. Tu auras
          besoin d'une application d'authentification.
        </p>
        <button
          type="button"
          onClick={() => setSetupOpen(true)}
          className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-button bg-accent-to px-4 font-medium text-sm text-white transition-opacity hover:opacity-90"
        >
          <ShieldCheck size={ICON_SIZE.md} strokeWidth={2} aria-hidden="true" />
          <span>Activer la 2FA</span>
        </button>

        {setupOpen ? <TwoFactorSetupDialog onClose={() => setSetupOpen(false)} /> : null}
      </div>
    );
  }

  return (
    <div className="mt-4">
      <div className="flex items-center gap-2 rounded-button bg-success-bg px-3 py-2 text-sm text-status-success">
        <ShieldCheck size={ICON_SIZE.md} strokeWidth={2} aria-hidden="true" />
        <span className="font-medium">La double authentification est active.</span>
      </div>

      <p className="mt-3 text-sm text-text-muted">
        Si tu perds accès à tes codes de secours, tu peux en régénérer de nouveaux ci-dessous. Les
        anciens codes seront alors invalidés.
      </p>

      {/* Actions : Régénérer (action neutre) à gauche, Désactiver (destructif) à droite
          avec un traitement visuel différencié pour marquer la hiérarchie. */}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => setRegenOpen(true)}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-button border border-bg-divider bg-bg-card px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip"
        >
          Régénérer les codes de secours
        </button>

        {/* Séparateur visuel — l'action destructive est isolée. */}
        <span className="hidden text-text-faint sm:block" aria-hidden="true">
          ·
        </span>

        <button
          type="button"
          onClick={() => setDisableOpen(true)}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-button border border-red-500/30 bg-red-500/[0.08] px-4 font-medium text-red-300 text-sm transition-colors hover:border-red-500/50 hover:bg-red-500/15 hover:text-red-200"
        >
          <ShieldOff size={ICON_SIZE.md} strokeWidth={2} aria-hidden="true" />
          <span>Désactiver la 2FA</span>
        </button>
      </div>

      {/* Codes régénérés : dialog modal (pas inline) pour forcer l'attention. */}
      {regeneratedCodes ? (
        <RegeneratedCodesDialog
          codes={regeneratedCodes}
          onClose={() => setRegeneratedCodes(null)}
        />
      ) : null}

      {disableOpen ? (
        <TwoFactorReauthDialog
          destructive
          title="Désactiver la double authentification ?"
          description="Confirme avec ton mot de passe et un code pour désactiver la 2FA."
          confirmLabel="Désactiver"
          isPending={disable2fa.isPending}
          isError={disable2fa.isError}
          onSubmit={handleDisable}
          onClose={() => setDisableOpen(false)}
        />
      ) : null}

      {regenOpen ? (
        <TwoFactorReauthDialog
          title="Régénérer les codes de secours"
          description="Tes anciens codes seront invalidés. Confirme avec ton mot de passe et un code."
          confirmLabel="Régénérer"
          isPending={regenerate.isPending}
          isError={regenerate.isError}
          onSubmit={handleRegenerate}
          onClose={() => setRegenOpen(false)}
        />
      ) : null}
    </div>
  );
}
