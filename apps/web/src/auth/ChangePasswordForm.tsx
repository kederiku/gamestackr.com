import { type FormEvent, useState } from "react";
import { api } from "@/api/queries";
import { PasswordStrengthMeter } from "@/auth/PasswordStrengthMeter";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { TextField } from "@/components/TextField";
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
      <TextField
        label="Mot de passe actuel"
        id="current-password"
        type="password"
        autoComplete="current-password"
        value={currentPassword}
        onChange={(e) => setCurrentPassword(e.target.value)}
      />

      <div>
        <TextField
          label="Nouveau mot de passe"
          id="new-password"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <PasswordStrengthMeter password={newPassword} />
      </div>

      <TextField
        label="Confirmer le nouveau mot de passe"
        id="confirm-password"
        type="password"
        autoComplete="new-password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        error={mismatch ? "Les mots de passe ne correspondent pas." : undefined}
      />

      <button type="submit" disabled={!canSubmit} className="action-primary">
        {changePassword.isPending ? <LoadingSpinner size="sm" /> : null}
        <span>Changer le mot de passe</span>
      </button>
    </form>
  );
}
