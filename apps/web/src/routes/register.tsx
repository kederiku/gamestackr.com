import { LEGAL_PATHS } from "@gamestackr/constants";
import { parseRegisterErrors, type RegisterFieldErrors } from "@gamestackr/utils";
import { type FormEvent, useId, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { ApiError } from "@/api/client";
import { api } from "@/api/queries";
import { authRequestError } from "@/auth/authErrors";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { AuthFrame, AuthHeading } from "@/components/auth/AuthFrame";
import { PrimaryButton } from "@/components/PrimaryButton";
import { PasswordField, TextField } from "@/components/TextField";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";
import { pageMeta } from "@/lib/routeMeta";

function safeNext(raw: string | null): string {
  if (!raw) return "/";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/";
  if (raw.startsWith("/login") || raw.startsWith("/register")) return "/";
  return raw;
}

/**
 * Page d'inscription publique — username/e-mail/mot de passe + acceptation
 * obligatoire des CGU et de la politique de confidentialité (RGPD art. 7 :
 * consentement actif). `useRegister` crée un compte INACTIF puis on redirige
 * vers `/verifier-email?email=...` : l'activation passe par un code à 6 chiffres
 * reçu par e-mail (double opt-in). Pas d'auto-login.
 *
 * ERREURS : on affiche les messages backend PAR CHAMP (`parseRegisterErrors`)
 * pour que l'utilisateur sache quoi corriger (username déjà pris, mot de passe
 * trop courant…). L'e-mail reste un message FIXE générique : le backend répond
 * une 200 identique que l'adresse existe ou non (anti-énumération), et le front
 * n'écho jamais de message d'e-mail (défense en profondeur).
 */
/** Auth/transactionnel → jamais de cache partagé. */
export const headers = privateNoCacheHeaders;

/** Page transactionnelle (auth) → noindex, follow. */
export function meta() {
  return pageMeta({
    title: "Créer un compte",
    description: "Crée ton compte Gamestackr.",
    noindex: true,
  });
}

export default function RegisterRoute() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const { data: user } = api.useMe();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [accepted, setAccepted] = useState(false);
  // Erreurs serveur par champ (posées dans `onError`, effacées au changement
  // de champ et au succès). État local plutôt que `register.error` réactif :
  // même mécanisme que l'écran mobile, testable identiquement.
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const register = api.useRegister();
  const termsErrorId = useId();

  if (user) {
    return <Navigate to={next} replace />;
  }

  const passwordsMismatch = confirm.length > 0 && password !== confirm;
  const canSubmit =
    Boolean(username && email && password && confirm) &&
    !passwordsMismatch &&
    accepted &&
    !register.isPending;

  // Une correction ne doit pas masquer les autres champs encore à reprendre.
  const clearError = (field: keyof RegisterFieldErrors) => {
    if (fieldErrors.general || fieldErrors[field]) {
      setFieldErrors({ ...fieldErrors, general: undefined, [field]: undefined });
    }
  };
  const onField =
    (field: keyof RegisterFieldErrors, setter: (value: string) => void) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      clearError(field);
      setter(e.target.value);
    };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setFieldErrors({});
    register.mutate(
      { username, email, password, accept_terms: accepted },
      {
        onSuccess: () => {
          // Redirection vers l'écran de saisie de code (l'e-mail est pré-rempli) :
          // l'activation se fait par code à 6 chiffres, plus par lien.
          navigate(`/verifier-email?email=${encodeURIComponent(email)}`);
        },
        onError: (error) => {
          setFieldErrors(
            error instanceof ApiError && error.status === 400
              ? parseRegisterErrors(error.status, error.body)
              : {
                  general: authRequestError(
                    error,
                    "Inscription indisponible. Réessaie dans un instant.",
                  ),
                },
          );
        },
      },
    );
  };

  return (
    <AuthFrame>
      <form onSubmit={handleSubmit}>
        <AuthHeading title="Créer un compte" step={1} />

        <div className="space-y-3 [@media(min-height:50rem)]:space-y-4">
          <TextField
            label="Nom d'utilisateur"
            type="text"
            autoComplete="username"
            autoCapitalize="off"
            autoCorrect="off"
            value={username}
            readOnly={register.isPending}
            onChange={onField("username", setUsername)}
            error={fieldErrors.username}
          />
          <TextField
            label="Adresse e-mail"
            type="email"
            autoComplete="email"
            autoCapitalize="off"
            autoCorrect="off"
            value={email}
            readOnly={register.isPending}
            onChange={onField("email", setEmail)}
            error={fieldErrors.email}
          />
          <PasswordField
            label="Mot de passe"
            autoComplete="new-password"
            value={password}
            readOnly={register.isPending}
            onChange={onField("password", setPassword)}
            error={fieldErrors.password}
          />
          <PasswordField
            label="Confirmer le mot de passe"
            visibilityTarget="la confirmation"
            autoComplete="new-password"
            value={confirm}
            readOnly={register.isPending}
            onChange={onField("general", setConfirm)}
            error={passwordsMismatch ? "Les mots de passe ne correspondent pas." : undefined}
          />
        </div>

        <label className="mt-5 flex items-start gap-2.5 text-sm text-text-muted">
          <input
            type="checkbox"
            checked={accepted}
            disabled={register.isPending}
            onChange={(e) => {
              clearError("terms");
              setAccepted(e.target.checked);
            }}
            aria-required="true"
            aria-invalid={Boolean(fieldErrors.terms)}
            aria-describedby={fieldErrors.terms ? termsErrorId : undefined}
            className="size-5 shrink-0 rounded border-bg-divider bg-bg-elevated accent-accent"
          />
          <span>
            J'accepte les{" "}
            <Link
              to={LEGAL_PATHS.terms}
              className="font-medium text-accent underline underline-offset-4 hover:text-text"
            >
              CGU
            </Link>{" "}
            et la{" "}
            <Link
              to={LEGAL_PATHS.privacy}
              className="font-medium text-accent underline underline-offset-4 hover:text-text"
            >
              politique de confidentialité
            </Link>
            .
          </span>
        </label>
        {fieldErrors.terms ? (
          <p id={termsErrorId} role="alert" className="mt-2 text-sm text-status-error">
            {fieldErrors.terms}
          </p>
        ) : null}

        {fieldErrors.general ? <AuthAlert>{fieldErrors.general}</AuthAlert> : null}

        <div className="mt-6">
          <PrimaryButton
            type="submit"
            label="Créer mon compte"
            loadingLabel="Inscription…"
            loading={register.isPending}
            disabled={!canSubmit}
          />
        </div>

        <p className="mt-2 text-center text-sm text-text-muted">
          Déjà un compte ?{" "}
          <Link
            to="/login"
            className="inline-flex min-h-11 items-center font-medium text-accent underline underline-offset-4 hover:text-text"
          >
            Se connecter
          </Link>
        </p>
      </form>
    </AuthFrame>
  );
}
