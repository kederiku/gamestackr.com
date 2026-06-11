import { ShieldCheck, ShieldOff } from "lucide-react";
import { useState } from "react";
import { api } from "@/api/queries";
import { RecoveryCodesPanel } from "@/auth/RecoveryCodesPanel";
import { TwoFactorReauthDialog, type TwoFactorReauthInput } from "@/auth/TwoFactorReauthDialog";
import { TwoFactorSetupDialog } from "@/auth/TwoFactorSetupDialog";
import { notify } from "@/lib/toast";

interface TwoFactorSectionProps {
  /** Source de vérité de l'état 2FA — `User.two_factor_enabled` (cache `me`). */
  enabled: boolean;
}

/**
 * Bloc 2FA de la section sécurité — pilote l'état activé / désactivé.
 *
 * WHY : `me.two_factor_enabled` est la SEULE source de vérité (servie par
 *   `GET /v1/me/`, invalidée par les mutations 2FA). Pas de champ dupliqué
 *   côté client. Selon l'état :
 *   - désactivé → bouton « Activer » ouvre `TwoFactorSetupDialog` (QR + code) ;
 *   - activé → état + bouton « Désactiver » (réauth) + « Régénérer les codes ».
 * STRUCTURE : 3 dialogues conditionnels (setup / disable / regenerate). La
 *   régénération affiche les nouveaux codes UNE fois via `RecoveryCodesPanel`.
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

  if (!enabled) {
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
          <ShieldCheck size={15} strokeWidth={2} aria-hidden="true" />
          <span>Activer la 2FA</span>
        </button>

        {setupOpen ? <TwoFactorSetupDialog onClose={() => setSetupOpen(false)} /> : null}
      </div>
    );
  }

  return (
    <div className="mt-4">
      <div className="flex items-center gap-2 rounded-button bg-green-400/[0.08] px-3 py-2 text-sm text-green-400">
        <ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />
        <span className="font-medium">La double authentification est active.</span>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => setRegenOpen(true)}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-button border border-bg-divider bg-bg-card px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip"
        >
          Régénérer les codes de secours
        </button>
        <button
          type="button"
          onClick={() => setDisableOpen(true)}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-button border border-red-500/30 bg-red-500/[0.08] px-4 font-medium text-red-300 text-sm transition-colors hover:border-red-500/50 hover:bg-red-500/15 hover:text-red-200"
        >
          <ShieldOff size={15} strokeWidth={2} aria-hidden="true" />
          <span>Désactiver la 2FA</span>
        </button>
      </div>

      {regeneratedCodes ? (
        <div className="mt-4">
          <RecoveryCodesPanel codes={regeneratedCodes} />
        </div>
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
