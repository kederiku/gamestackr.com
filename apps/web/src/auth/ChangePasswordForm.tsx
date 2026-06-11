import { type FormEvent, useId, useState } from "react";
import { api } from "@/api/queries";
import { PasswordStrengthMeter } from "@/auth/PasswordStrengthMeter";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { notify } from "@/lib/toast";

/**
 * Formulaire de changement de mot de passe (compte connecté).
 *
 * WHY : section sécurité des paramètres. `useChangePassword` POST
 *   `{ current_password, new_password }` ; le web reste connecté en cas de
 *   succès (le backend ne révoque pas la session courante). 400 si le mot de
 *   passe actuel est faux ou le nouveau trop faible — message remonté via toast.
 * STRUCTURE : 3 champs (actuel / nouveau + indicateur de robustesse /
 *   confirmation) + CTA. Reset des champs au succès.
 */
export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const changePassword = api.useChangePassword();
  const mismatchId = useId();

  const mismatch = confirm.length > 0 && newPassword !== confirm;
  const canSubmit =
    Boolean(currentPassword && newPassword && confirm) && !mismatch && !changePassword.isPending;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    changePassword.mutate(
      { current_password: currentPassword, new_password: newPassword },
      {
        onSuccess: () => {
          notify.success("Mot de passe mis à jour.");
          setCurrentPassword("");
          setNewPassword("");
          setConfirm("");
        },
        onError: (err) => notify.error(err),
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4">
      <label htmlFor="current-password" className="block">
        <span className="font-medium text-sm text-text">Mot de passe actuel</span>
        <input
          id="current-password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="mt-1.5 w-full rounded-button border border-bg-divider bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent-to"
        />
      </label>

      <div>
        <label htmlFor="new-password" className="block">
          <span className="font-medium text-sm text-text">Nouveau mot de passe</span>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="mt-1.5 w-full rounded-button border border-bg-divider bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent-to"
          />
        </label>
        <PasswordStrengthMeter password={newPassword} />
      </div>

      <label htmlFor="confirm-password" className="block">
        <span className="font-medium text-sm text-text">Confirmer le nouveau mot de passe</span>
        <input
          id="confirm-password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-invalid={mismatch}
          aria-describedby={mismatch ? mismatchId : undefined}
          className="mt-1.5 w-full rounded-button border border-bg-divider bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent-to"
        />
      </label>
      {mismatch ? (
        <p id={mismatchId} role="alert" className="text-red-400 text-sm">
          Les mots de passe ne correspondent pas.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={!canSubmit}
        className="inline-flex h-10 items-center gap-1.5 rounded-button bg-accent-to px-4 font-medium text-sm text-white transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {changePassword.isPending ? <LoadingSpinner size="sm" /> : null}
        <span>Changer le mot de passe</span>
      </button>
    </form>
  );
}
