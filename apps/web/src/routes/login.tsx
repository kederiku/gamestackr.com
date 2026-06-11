import { LEGAL_PATHS } from "@gamestackr/constants";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ShieldCheck } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { api } from "@/api/queries";
import { AuthBackdrop } from "@/auth/AuthBackdrop";
import { AuthOtpInput } from "@/auth/AuthOtpInput";
import { AuthPageHeader } from "@/auth/AuthPageHeader";
import { AuthWordmark } from "@/auth/AuthWordmark";
import { GradientButton } from "@/components/GradientButton";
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
 * WHY : seule route hors `AppLayout` (pas de Header/Footer) — full-screen
 *   centré. Supporte `?next=<path>` pour rediriger après login (sanitisé
 *   contre les open-redirects via `safeNext`).
 * STRUCTURE : deux sous-états (`useState`) — `credentials` (username/password)
 *   et `2fa` (code TOTP, ou code de secours). Le login en deux temps : si la
 *   réponse est `2fa_required`, AUCUNE session n'est posée et on bascule sur
 *   l'écran de saisie du code en conservant le `pendingToken` (en `useState`
 *   local, JAMAIS persisté). `completeTwoFactorLogin` établit alors la session.
 * IDENTITY : AuthBackdrop (halos CSS) + carte glass (auth-glass-card) +
 *   AuthWordmark avec tagline + AnimatePresence pour la transition vers 2FA.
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
  const completeTwoFactor = api.useCompleteTwoFactorLogin();
  const acceptTerms = api.useAcceptTerms();
  const reduceMotion = useReducedMotion();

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
        onError: () => notify.error("Identifiants incorrects"),
      },
    );
  };

  // Variants Framer Motion pour la transition credentials ↔ 2FA.
  // Slide léger (20px) + fade. Le sens dépend de la direction.
  const slideVariants = {
    enter: (direction: number) => ({
      opacity: 0,
      x: reduceMotion ? 0 : direction * 20,
    }),
    center: { opacity: 1, x: 0 },
    exit: (direction: number) => ({
      opacity: 0,
      x: reduceMotion ? 0 : direction * -20,
    }),
  };

  const isIn2fa = Boolean(pendingToken);
  const direction = isIn2fa ? 1 : -1;

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <AuthBackdrop />

      <div className="auth-glass-card relative z-10 w-full max-w-md">
        <AnimatePresence mode="wait" custom={direction}>
          {isIn2fa ? (
            <motion.div
              key="2fa"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <TwoFactorStep
                username={username}
                isPending={completeTwoFactor.isPending}
                isError={completeTwoFactor.isError}
                onBack={() => {
                  setPendingToken(null);
                  completeTwoFactor.reset();
                }}
                onSubmit={(payload) =>
                  completeTwoFactor.mutate(
                    // biome-ignore lint/style/noNonNullAssertion: pendingToken non-null quand isIn2fa est true
                    { pendingToken: pendingToken!, ...payload },
                    {
                      onSuccess: onAuthenticated,
                      onError: () => notify.error("Code invalide. Réessaie."),
                    },
                  )
                }
                onChange={() => {
                  if (completeTwoFactor.isError) completeTwoFactor.reset();
                }}
              />
            </motion.div>
          ) : (
            <motion.div
              key="credentials"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <form onSubmit={handleSubmit}>
                <AuthWordmark showTagline />

                <label className="mb-4 block">
                  <span className="mb-2 block font-medium text-sm text-text-muted">
                    Nom d'utilisateur
                  </span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      // Masque le message d'erreur dès que l'utilisateur recommence
                      // à saisir (sinon l'erreur reste affichée jusqu'au prochain submit).
                      if (login.isError) login.reset();
                    }}
                    autoCapitalize="off"
                    autoCorrect="off"
                    autoComplete="username"
                    placeholder="admin"
                    className="h-12 w-full rounded-card border border-bg-divider bg-bg-card px-4 text-base text-text outline-none placeholder:text-text-dim focus:border-accent-to"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block font-medium text-sm text-text-muted">
                    Mot de passe
                  </span>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (login.isError) login.reset();
                    }}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="h-12 w-full rounded-card border border-bg-divider bg-bg-card px-4 text-base text-text outline-none placeholder:text-text-dim focus:border-accent-to"
                  />
                </label>

                <p className="mt-2 text-right">
                  <Link
                    to="/mot-de-passe-oublie"
                    className="text-accent-to text-sm underline-offset-2 hover:underline"
                  >
                    Mot de passe oublié ?
                  </Link>
                </p>

                {login.isError ? (
                  <p role="alert" className="mt-3 text-sm text-status-error">
                    Échec de la connexion. Vérifiez vos identifiants.
                  </p>
                ) : null}

                <div className="mt-8">
                  <GradientButton
                    type="submit"
                    label="Se connecter"
                    loading={login.isPending}
                    disabled={!username || !password || login.isPending}
                  />
                </div>

                <p className="mt-6 text-center text-sm text-text-muted">
                  Pas de compte ?{" "}
                  <Link
                    to="/register"
                    className="text-accent-to underline-offset-2 hover:underline"
                  >
                    S'inscrire
                  </Link>
                </p>

                <p className="mt-4 text-center text-text-dim text-xs leading-relaxed">
                  En vous connectant, vous acceptez nos{" "}
                  <Link
                    to={LEGAL_PATHS.terms}
                    className="underline-offset-2 hover:text-text-muted hover:underline"
                  >
                    CGU
                  </Link>{" "}
                  et notre{" "}
                  <Link
                    to={LEGAL_PATHS.privacy}
                    className="underline-offset-2 hover:text-text-muted hover:underline"
                  >
                    politique de confidentialité
                  </Link>
                  .
                </p>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

interface TwoFactorStepProps {
  username: string;
  isPending: boolean;
  isError: boolean;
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
  isError,
  onBack,
  onSubmit,
  onChange,
}: TwoFactorStepProps) {
  const [code, setCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);

  const canSubmit = useRecovery ? recoveryCode.trim().length > 0 : code.length === 6;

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
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ChevronLeft size={ICON_SIZE.sm} aria-hidden="true" />
        Retour à la connexion
      </button>

      <AuthPageHeader
        icon={ShieldCheck}
        title="Vérification en deux étapes"
        subtitle={useRecovery ? "Saisis l'un de tes codes de secours." : `Code pour @${username}`}
        eyebrow="Connexion · Étape 2 sur 2"
      />

      {useRecovery ? (
        <label className="block">
          <span className="mb-2 block font-medium text-sm text-text-muted">Code de secours</span>
          <input
            type="text"
            autoComplete="one-time-code"
            value={recoveryCode}
            onChange={(e) => {
              setRecoveryCode(e.target.value);
              onChange();
            }}
            placeholder="xxxx-xxxx"
            className="h-12 w-full rounded-card border border-bg-divider bg-bg-card px-4 text-center font-mono text-lg text-text tracking-widest outline-none placeholder:text-text-dim placeholder:tracking-normal focus:border-accent-to"
          />
        </label>
      ) : (
        // biome-ignore lint/a11y/noLabelWithoutControl: AuthOtpInput rend l'<input> associé (association implicite par imbrication) — Biome ne traverse pas le composant.
        <label className="block">
          <span className="mb-2 block font-medium text-sm text-text-muted">
            Code de vérification
          </span>
          <AuthOtpInput
            value={code}
            hasError={isError}
            onChange={(v) => {
              setCode(v);
              onChange();
            }}
          />
        </label>
      )}

      {isError ? (
        <p role="alert" className="mt-3 text-sm text-status-error">
          Code invalide. Réessaie.
        </p>
      ) : null}

      <div className="mt-8">
        <GradientButton
          type="submit"
          label="Confirmer la connexion"
          loading={isPending}
          disabled={!canSubmit || isPending}
        />
      </div>

      <p className="mt-6 text-center text-sm text-text-muted">
        <button
          type="button"
          onClick={() => {
            setUseRecovery((v) => !v);
            onChange();
          }}
          className="text-accent-to underline-offset-2 hover:underline"
        >
          {useRecovery ? "Utiliser un code de l'application" : "Utiliser un code de secours"}
        </button>
      </p>
    </form>
  );
}
