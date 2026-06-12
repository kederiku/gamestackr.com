import { LEGAL_PATHS } from "@gamestackr/constants";
import { parseRegisterErrors, type RegisterFieldErrors } from "@gamestackr/utils";
import { type FormEvent, useId, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { ApiError } from "@/api/client";
import { api } from "@/api/queries";
import { AuthBackdrop } from "@/auth/AuthBackdrop";
import { AuthWordmark } from "@/auth/AuthWordmark";
import { GradientButton } from "@/components/GradientButton";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";
import { pageMeta } from "@/lib/routeMeta";
import { notify } from "@/lib/toast";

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
 * IDENTITY : AuthBackdrop (halos CSS) + carte glass (auth-glass-card) +
 *   AuthWordmark avec tagline.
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
  const mismatchId = useId();
  const usernameErrorId = useId();
  const emailErrorId = useId();
  const passwordErrorId = useId();
  const termsErrorId = useId();
  const generalErrorId = useId();

  if (user) {
    return <Navigate to={next} replace />;
  }

  const passwordsMismatch = confirm.length > 0 && password !== confirm;
  const canSubmit =
    Boolean(username && email && password && confirm) &&
    !passwordsMismatch &&
    accepted &&
    !register.isPending;

  // Efface les erreurs serveur dès que l'utilisateur modifie un champ (sinon le
  // message resterait affiché pendant la correction). Bail-out si déjà vide.
  const clearErrors = () => setFieldErrors((prev) => (Object.keys(prev).length ? {} : prev));
  const onField = (setter: (value: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    clearErrors();
    setter(e.target.value);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    register.mutate(
      { username, email, password, accept_terms: accepted },
      {
        onSuccess: () => {
          setFieldErrors({});
          notify.success("Compte créé. Vérifie ton e-mail pour l'activer.");
          // Redirection vers l'écran de saisie de code (l'e-mail est pré-rempli) :
          // l'activation se fait par code à 6 chiffres, plus par lien.
          navigate(`/verifier-email?email=${encodeURIComponent(email)}`);
        },
        // Erreurs par champ affichées inline (cf. `fieldErrors`). On ne toaste
        // QUE le message GLOBAL (throttle, panne réseau) ; jamais de message
        // révélant l'existence d'un e-mail (anti-énumération côté backend +
        // `parseRegisterErrors` qui n'écho jamais le message d'e-mail).
        onError: (error) => {
          const errs =
            error instanceof ApiError
              ? parseRegisterErrors(error.status, error.body)
              : { general: "Inscription impossible. Vérifie tes informations et réessaie." };
          setFieldErrors(errs);
          if (errs.general) notify.error(errs.general);
        },
      },
    );
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <AuthBackdrop />

      <div className="auth-glass-card relative z-10 w-full max-w-md">
        <form onSubmit={handleSubmit}>
          <AuthWordmark showTagline />

          <label className="mb-4 block">
            <span className="mb-2 block font-medium text-sm text-text-muted">
              Nom d'utilisateur
            </span>
            <input
              type="text"
              value={username}
              onChange={onField(setUsername)}
              autoCapitalize="off"
              autoCorrect="off"
              aria-invalid={Boolean(fieldErrors.username)}
              aria-describedby={fieldErrors.username ? usernameErrorId : undefined}
              className="h-12 w-full rounded-card border border-bg-divider bg-bg-card px-4 text-base text-text outline-none placeholder:text-text-dim focus:border-accent-to"
            />
            {fieldErrors.username ? (
              <span
                id={usernameErrorId}
                role="alert"
                className="mt-2 block text-sm text-status-error"
              >
                {fieldErrors.username}
              </span>
            ) : null}
          </label>

          <label className="mb-4 block">
            <span className="mb-2 block font-medium text-sm text-text-muted">Adresse e-mail</span>
            <input
              type="email"
              value={email}
              onChange={onField(setEmail)}
              autoCapitalize="off"
              autoCorrect="off"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? emailErrorId : undefined}
              className="h-12 w-full rounded-card border border-bg-divider bg-bg-card px-4 text-base text-text outline-none placeholder:text-text-dim focus:border-accent-to"
            />
            {fieldErrors.email ? (
              <span id={emailErrorId} role="alert" className="mt-2 block text-sm text-status-error">
                {fieldErrors.email}
              </span>
            ) : null}
          </label>

          <label className="mb-4 block">
            <span className="mb-2 block font-medium text-sm text-text-muted">Mot de passe</span>
            <input
              type="password"
              value={password}
              onChange={onField(setPassword)}
              autoComplete="new-password"
              placeholder="••••••••"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? passwordErrorId : undefined}
              className="h-12 w-full rounded-card border border-bg-divider bg-bg-card px-4 text-base text-text outline-none placeholder:text-text-dim focus:border-accent-to"
            />
            {fieldErrors.password ? (
              <span
                id={passwordErrorId}
                role="alert"
                className="mt-2 block text-sm text-status-error"
              >
                {fieldErrors.password}
              </span>
            ) : null}
          </label>

          <label className="block">
            <span className="mb-2 block font-medium text-sm text-text-muted">
              Confirmer le mot de passe
            </span>
            <input
              type="password"
              value={confirm}
              onChange={onField(setConfirm)}
              autoComplete="new-password"
              placeholder="••••••••"
              aria-invalid={passwordsMismatch}
              aria-describedby={passwordsMismatch ? mismatchId : undefined}
              className="h-12 w-full rounded-card border border-bg-divider bg-bg-card px-4 text-base text-text outline-none placeholder:text-text-dim focus:border-accent-to"
            />
          </label>
          {passwordsMismatch ? (
            <p id={mismatchId} role="alert" className="mt-2 text-sm text-status-error">
              Les mots de passe ne correspondent pas.
            </p>
          ) : null}

          <label className="mt-5 flex items-start gap-2.5 text-sm text-text-muted">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => {
                clearErrors();
                setAccepted(e.target.checked);
              }}
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.terms)}
              aria-describedby={fieldErrors.terms ? termsErrorId : undefined}
              className="mt-0.5 size-4 shrink-0 rounded border-bg-divider bg-bg-elevated accent-accent-to"
            />
            <span>
              J'accepte les{" "}
              <Link
                to={LEGAL_PATHS.terms}
                className="text-accent-to underline-offset-2 hover:underline"
              >
                CGU
              </Link>{" "}
              et la{" "}
              <Link
                to={LEGAL_PATHS.privacy}
                className="text-accent-to underline-offset-2 hover:underline"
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

          {fieldErrors.general ? (
            <p id={generalErrorId} role="alert" className="mt-3 text-sm text-status-error">
              {fieldErrors.general}
            </p>
          ) : null}

          <div className="mt-6">
            <GradientButton
              type="submit"
              label="Créer mon compte"
              loading={register.isPending}
              disabled={!canSubmit}
            />
          </div>

          <p className="mt-6 text-center text-sm text-text-muted">
            Déjà un compte ?{" "}
            <Link to="/login" className="text-accent-to underline-offset-2 hover:underline">
              Se connecter
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
