import { LEGAL_PATHS } from "@gamestackr/constants";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft } from "lucide-react";
import { type FormEvent, useId, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { ApiError } from "@/api/client";
import { api } from "@/api/queries";
import { AuthCodeField } from "@/auth/AuthOtpInput";
import { authRequestError } from "@/auth/authErrors";
import { useAuthStepMotion } from "@/auth/useAuthStepMotion";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { AuthFrame, AuthHeading } from "@/components/auth/AuthFrame";
import { PrimaryButton } from "@/components/PrimaryButton";
import { PasswordField, TextField } from "@/components/TextField";
import { ICON_SIZE } from "@/lib/icons";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";
import { pageMeta } from "@/lib/routeMeta";
import { notify } from "@/lib/toast";

/**
 * Sanitise le paramètre `?next=` pour prévenir les open-redirects.
 *
 * Règles : on accepte uniquement un chemin interne commençant par "/" MAIS
 * qui ne commence PAS par "//" (URL relative-de-protocole comme //attacker.com)
 * et différent de "/login" (évite les boucles de redirect).
 *
 * Exportée pour tests unitaires directs (src/tests/lib/safeNext.test.ts).
 */
export function safeNext(raw: string | null): string {
  if (!raw) return "/";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/";
  if (raw.startsWith("/login")) return "/";
  return raw;
}

/**
 * Page de connexion — formulaire username/password, avec second facteur (2FA).
 *
 * WHY : route hors `AppLayout` (pas de Header/Footer) — full-screen
 *   centré. Supporte `?next=<path>` pour rediriger après login (sanitisé
 *   contre les open-redirects via `safeNext`).
 * STRUCTURE : deux sous-états (`useState`) — `credentials` (username/password)
 *   et `2fa` (code TOTP, ou code de secours). Le login en deux temps : si la
 *   réponse est `2fa_required`, AUCUNE session n'est posée et on bascule sur
 *   l'écran de saisie du code en conservant le `pendingToken` (en `useState`
 *   local, JAMAIS persisté). `completeTwoFactorLogin` établit alors la session.

 * DEPS :
 *   - `api.useMe()` (redirect si déjà connecté)
 *   - `api.useLogin()` (mutation — renvoie un `LoginResult` discriminé)
 *   - `api.useCompleteTwoFactorLogin()` (complète l'étape 2FA)
 *   - `useSearchParams()` (lecture `?next=`)
 */
/** Auth/transactionnel → jamais de cache partagé. */
export const headers = privateNoCacheHeaders;

/** Page transactionnelle (auth) → noindex, follow. */
export function meta() {
  return pageMeta({
    title: "Se connecter",
    description: "Connecte-toi à ton compte Gamestackr.",
    noindex: true,
  });
}

export default function LoginRoute() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const { data: user } = api.useMe();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  // Sous-état 2FA : `pendingToken` non-null ⇒ on affiche l'écran de code.
  // JAMAIS persisté (durée de vie = ce composant monté).
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const login = api.useLogin();
  const loginErrorId = useId();
  const credentialsRejected = login.error instanceof ApiError && login.error.status === 401;
  const completeTwoFactor = api.useCompleteTwoFactorLogin();
  const acceptTerms = api.useAcceptTerms();
  const stepMotion = useAuthStepMotion();

  if (user) {
    return <Navigate to={next} replace />;
  }

  const onAuthenticated = () => {
    // Repli RGPD pour les comptes pré-existants (créés avant l'écran
    // d'inscription) : on enregistre l'acceptation des versions courantes
    // (idempotent côté serveur). Fire-and-forget, ne bloque pas l'UX.
    acceptTerms.mutate({ document_type: "terms" });
    acceptTerms.mutate({ document_type: "privacy" });
    notify.success("Connecté");
    navigate(next, { replace: true });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!username || !password || login.isPending) return;
    login.mutate(
      { username, password },
      {
        onSuccess: (result) => {
          if (result.status === "2fa_required") {
            // Identifiants valides mais 2FA active : on bascule sur l'écran de
            // code sans aucune session posée.
            setPendingToken(result.pendingToken);
            return;
          }
          onAuthenticated();
        },
      },
    );
  };

  const isIn2fa = Boolean(pendingToken);
  const direction = isIn2fa ? 1 : -1;

  return (
    <AuthFrame>
      <AnimatePresence initial={false} mode="wait" custom={direction}>
        {isIn2fa ? (
          <motion.div key="2fa" custom={direction} {...stepMotion}>
            <TwoFactorStep
              username={username}
              isPending={completeTwoFactor.isPending}
              error={completeTwoFactor.error}
              onBack={() => {
                setPendingToken(null);
                completeTwoFactor.reset();
              }}
              onSubmit={(payload) =>
                completeTwoFactor.mutate(
                  // biome-ignore lint/style/noNonNullAssertion: pendingToken non-null quand isIn2fa est true
                  { pendingToken: pendingToken!, ...payload },
                  { onSuccess: onAuthenticated },
                )
              }
              onChange={() => {
                if (completeTwoFactor.isError) completeTwoFactor.reset();
              }}
            />
          </motion.div>
        ) : (
          <motion.div key="credentials" custom={direction} {...stepMotion}>
            <form onSubmit={handleSubmit}>
              <AuthHeading
                title="Connexion"
                subtitle="Retrouve tes favoris et reprends tes vidéos."
              />

              <div className="mb-4">
                <TextField
                  label="Nom d'utilisateur"
                  type="text"
                  value={username}
                  readOnly={login.isPending}
                  aria-invalid={credentialsRejected}
                  aria-describedby={credentialsRejected ? loginErrorId : undefined}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    // Masque le message d'erreur dès que l'utilisateur recommence
                    // à saisir (sinon l'erreur reste affichée jusqu'au prochain submit).
                    if (login.isError) login.reset();
                  }}
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="username"
                />
              </div>

              <PasswordField
                label="Mot de passe"
                value={password}
                readOnly={login.isPending}
                aria-invalid={credentialsRejected}
                aria-describedby={credentialsRejected ? loginErrorId : undefined}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (login.isError) login.reset();
                }}
                autoComplete="current-password"
              />

              <p className="text-right">
                <Link
                  to="/mot-de-passe-oublie"
                  className="inline-flex min-h-11 items-center text-accent text-sm underline-offset-4 hover:underline"
                >
                  Mot de passe oublié ?
                </Link>
              </p>

              {login.isError ? (
                <AuthAlert id={loginErrorId}>
                  {credentialsRejected
                    ? "Échec de la connexion. Vérifie tes identifiants."
                    : authRequestError(
                        login.error,
                        "Connexion impossible pour le moment. Réessaie dans un instant.",
                      )}
                </AuthAlert>
              ) : null}

              <div className="mt-3">
                <PrimaryButton
                  type="submit"
                  label="Se connecter"
                  loadingLabel="Connexion…"
                  loading={login.isPending}
                  disabled={!username || !password || login.isPending}
                />
              </div>

              <p className="mt-2 text-center text-sm text-text-muted">
                Pas de compte ?{" "}
                <Link
                  to="/register"
                  className="inline-flex min-h-11 items-center font-medium text-accent underline underline-offset-4 hover:text-text"
                >
                  S'inscrire
                </Link>
              </p>

              <p className="mt-2 text-balance text-center text-text-dim text-xs leading-relaxed">
                En te connectant, tu acceptes nos{" "}
                <Link
                  to={LEGAL_PATHS.terms}
                  className="underline underline-offset-2 hover:text-text"
                >
                  CGU
                </Link>{" "}
                et notre{" "}
                <Link
                  to={LEGAL_PATHS.privacy}
                  className="underline underline-offset-2 hover:text-text"
                >
                  politique de confidentialité
                </Link>
                .
              </p>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthFrame>
  );
}

interface TwoFactorStepProps {
  username: string;
  isPending: boolean;
  error: Error | null;
  onBack: () => void;
  onSubmit: (payload: { code?: string; recoveryCode?: string }) => void;
  onChange: () => void;
}

/**
 * Sous-écran 2FA du login : saisie d'un code TOTP, ou bascule sur un code de
 * secours. Le `pendingToken` reste chez le parent (en `useState`, jamais
 * persisté) : il le lie lui-même dans `onSubmit`, jamais transmis ici.
 * Le `username` est rappelé dans le sous-titre pour contextualiser le compte
 * concerné.
 */
function TwoFactorStep({
  username,
  isPending,
  error,
  onBack,
  onSubmit,
  onChange,
}: TwoFactorStepProps) {
  const [code, setCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const codeErrorId = useId();

  const codeRejected = error instanceof ApiError && error.status === 400;
  const expired = error instanceof ApiError && error.status === 401;
  const canSubmit = !expired && (useRecovery ? recoveryCode.trim().length > 0 : code.length === 6);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit || isPending) return;
    if (useRecovery) {
      onSubmit({ recoveryCode: recoveryCode.trim() });
    } else {
      onSubmit({ code });
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {/* Retour : placé au-dessus du header pour qu'il soit le premier élément
          interactif, plus visible et logique dans la lecture. */}
      <button
        type="button"
        disabled={isPending}
        onClick={onBack}
        className="mb-4 inline-flex min-h-11 items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ChevronLeft size={ICON_SIZE.sm} aria-hidden="true" />
        Retour à la connexion
      </button>

      <AuthHeading
        title="Vérification en deux étapes"
        subtitle={
          useRecovery
            ? "Saisis l'un de tes codes de secours."
            : `Saisis le code de ton application pour @${username}.`
        }
        step={2}
      />

      {useRecovery ? (
        <TextField
          label="Code de secours"
          type="text"
          autoComplete="one-time-code"
          value={recoveryCode}
          autoFocus
          readOnly={isPending || expired}
          aria-invalid={codeRejected}
          aria-describedby={codeRejected ? codeErrorId : undefined}
          onChange={(e) => {
            setRecoveryCode(e.target.value);
            onChange();
          }}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="text-center font-mono tracking-widest"
        />
      ) : (
        <AuthCodeField
          value={code}
          readOnly={isPending || expired}
          hasError={codeRejected}
          autoFocus
          aria-describedby={codeRejected ? codeErrorId : undefined}
          onChange={(v) => {
            setCode(v);
            onChange();
          }}
        />
      )}

      {error ? (
        <AuthAlert id={codeErrorId}>
          {codeRejected
            ? "Code invalide. Réessaie."
            : authRequestError(
                error,
                "Vérification impossible pour le moment. Réessaie dans un instant.",
              )}
        </AuthAlert>
      ) : null}

      <div className="mt-6">
        <PrimaryButton
          type="submit"
          label="Confirmer la connexion"
          loadingLabel="Vérification…"
          loading={isPending}
          disabled={!canSubmit || isPending}
        />
      </div>

      <p className="mt-6 text-center text-sm text-text-muted">
        <button
          type="button"
          disabled={isPending || expired}
          onClick={() => {
            setUseRecovery((v) => !v);
            onChange();
          }}
          className="min-h-11 font-medium text-accent underline underline-offset-4 hover:text-text"
        >
          {useRecovery ? "Utiliser un code de l'application" : "Utiliser un code de secours"}
        </button>
      </p>
    </form>
  );
}
