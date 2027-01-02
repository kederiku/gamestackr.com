import { type FormEvent, useState } from "react";
import { ApiError } from "@/api/client";
import { api } from "@/api/queries";
import { authRequestError } from "@/auth/authErrors";
import { PasswordStrengthMeter } from "@/auth/PasswordStrengthMeter";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { PrimaryButton } from "@/components/PrimaryButton";
import { PasswordField } from "@/components/TextField";
import { notify } from "@/lib/toast";

/**
 * Formulaire de changement de mot de passe (compte connecté).
 *
 * WHY : section sécurité des paramètres. `useChangePassword` POST
 *   `{ current_password, new_password }` ; le web reste connecté en cas de
 *   succès (le backend ne révoque pas la session courante). 400 si le mot de
 *   passe actuel est faux ou le nouveau trop faible — erreur liée au champ.
 * STRUCTURE : 3 champs (actuel / nouveau + indicateur de robustesse /
 *   confirmation) + CTA. Reset des champs au succès.
 */
export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const changePassword = api.useChangePassword();
  const { error, isPending } = changePassword;
  const fields =
    error instanceof ApiError &&
    error.status === 400 &&
    error.body &&
    typeof error.body === "object"
      ? error.body
      : null;
  const currentRejected = fields && "current_password" in fields;
  const newRejected = fields && ("new_password" in fields || "non_field_errors" in fields);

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
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4">
      <PasswordField
        label="Mot de passe actuel"
        visibilityTarget="le mot de passe actuel"
        id="current-password"
        autoComplete="current-password"
        value={currentPassword}
        readOnly={isPending}
        error={currentRejected ? "Mot de passe actuel incorrect." : undefined}
        onChange={(e) => {
          setCurrentPassword(e.target.value);
          if (error && !newRejected) changePassword.reset();
        }}
      />

      <div>
        <PasswordField
          label="Nouveau mot de passe"
          visibilityTarget="le nouveau mot de passe"
          id="new-password"
          autoComplete="new-password"
          value={newPassword}
          readOnly={isPending}
          error={newRejected ? "Choisis un mot de passe plus robuste." : undefined}
          onChange={(e) => {
            setNewPassword(e.target.value);
            if (error && !currentRejected) changePassword.reset();
          }}
        />
        <PasswordStrengthMeter password={newPassword} />
      </div>

      <PasswordField
        label="Confirmer le nouveau mot de passe"
        visibilityTarget="la confirmation"
        id="confirm-password"
        autoComplete="new-password"
        value={confirm}
        readOnly={isPending}
        onChange={(e) => setConfirm(e.target.value)}
        error={mismatch ? "Les mots de passe ne correspondent pas." : undefined}
      />

      {error && !currentRejected && !newRejected ? (
        <AuthAlert>
          {authRequestError(
            error,
            "Impossible de modifier le mot de passe. Réessaie dans un instant.",
          )}
        </AuthAlert>
      ) : null}
      <PrimaryButton
        type="submit"
        disabled={!canSubmit}
        loading={isPending}
        label="Changer le mot de passe"
        loadingLabel="Mise à jour…"
        className="sm:w-auto"
      />
    </form>
  );
}
