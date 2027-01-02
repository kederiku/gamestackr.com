import type { User } from "@gamestackr/api-client";
import { Save } from "lucide-react";
import { type FormEvent, useState } from "react";
import { api } from "@/api/queries";
import { authRequestError, fieldError } from "@/auth/authErrors";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { PasswordField, TextField } from "@/components/TextField";
import { notify } from "@/lib/toast";

type Field = "first_name" | "last_name" | "email";

/** Les champs modifiés restent en place lors d'une relecture du même compte. */
export function ProfileForm({ user }: { user: User }) {
  const update = api.useUpdateProfile();
  const [draft, setDraft] = useState<Partial<Record<Field, string>>>({});
  const [password, setPassword] = useState("");
  const emailChanged =
    draft.email !== undefined &&
    draft.email.trim().toLowerCase() !== (user.email ?? "").toLowerCase();
  const passwordError = fieldError(update.error, "current_password");
  const errors = {
    email: fieldError(update.error, "email"),
    first_name: fieldError(update.error, "first_name"),
    last_name: fieldError(update.error, "last_name"),
  };

  function bind(key: Field) {
    return {
      value: draft[key] ?? user[key] ?? "",
      disabled: update.isPending,
      error: errors[key],
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
        if (update.isError) update.reset();
        if (key === "email") setPassword("");
        setDraft({ ...draft, [key]: event.target.value });
      },
    };
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (update.isPending || (emailChanged && !password)) return;
    update.mutate(emailChanged ? { ...draft, current_password: password } : draft, {
      onSuccess: () => {
        setDraft({});
        setPassword("");
        notify.success("Profil mis à jour.");
      },
    });
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="first_name"
          autoComplete="given-name"
          label="Prénom"
          {...bind("first_name")}
        />
        <TextField id="last_name" autoComplete="family-name" label="Nom" {...bind("last_name")} />
      </div>
      <TextField
        id="email"
        autoComplete="email"
        label="Adresse e-mail"
        type="email"
        {...bind("email")}
      />
      {emailChanged && (
        <PasswordField
          label="Mot de passe pour modifier l’adresse e-mail"
          visibilityTarget="le mot de passe de confirmation de l’adresse"
          autoComplete="current-password"
          required
          value={password}
          disabled={update.isPending}
          error={
            passwordError ? "Mot de passe incorrect. Vérifie ton mot de passe actuel." : undefined
          }
          onChange={(e) => {
            if (update.isError) update.reset();
            setPassword(e.target.value);
          }}
        />
      )}
      {update.isError &&
        !(emailChanged && passwordError) &&
        !Object.values(errors).some(Boolean) && (
          <AuthAlert>
            {authRequestError(
              update.error,
              "Impossible d’enregistrer tes informations. Vérifie ta connexion et réessaie.",
            )}
          </AuthAlert>
        )}
      <button
        type="submit"
        disabled={update.isPending || (emailChanged && !password)}
        aria-busy={update.isPending || undefined}
        className="action-primary"
      >
        {update.isPending ? (
          <LoadingSpinner size="sm" label="Enregistrement en cours" />
        ) : (
          <Save size={15} strokeWidth={2} aria-hidden="true" />
        )}
        <span>Enregistrer</span>
      </button>
    </form>
  );
}
