import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { KeyRound, Mail } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "@/api/queries";
import { AuthBackdrop } from "@/auth/AuthBackdrop";
import { AuthOtpInput } from "@/auth/AuthOtpInput";
import { AuthPageHeader } from "@/auth/AuthPageHeader";
import { AuthWordmark } from "@/auth/AuthWordmark";
import { PasswordStrengthMeter } from "@/auth/PasswordStrengthMeter";
import { GradientButton } from "@/components/GradientButton";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";
import { pageMeta } from "@/lib/routeMeta";
import { notify } from "@/lib/toast";

/** Durée du cooldown avant de pouvoir renvoyer un code (anti-spam UI). */
const RESEND_COOLDOWN_SECONDS = 30;

/**
 * Réinitialisation de mot de passe par code — `/mot-de-passe-oublie`.
 *
 * WHY : un seul composant, deux sous-états (`useState`) — `request` (l'utilisateur
 *   saisit son e-mail, on déclenche l'envoi d'un code, message NEUTRE
 *   anti-énumération) puis `confirm` (e-mail pré-rempli + code + nouveau mot de
 *   passe avec indicateur de robustesse). Le succès redirige vers la connexion.
 * STRUCTURE : carte glass + AuthBackdrop. Wordmark discret sans tagline (page
 *   utilitaire). AnimatePresence pour la transition request → confirm (fade +
 *   slide léger). Shake sur code invalide (AuthOtpInput hasError).
 */
/** Auth/transactionnel → jamais de cache partagé. */
export const headers = privateNoCacheHeaders;

/** Page transactionnelle (auth) → noindex, follow. */
export function meta() {
  return pageMeta({
    title: "Mot de passe oublié",
    description: "Réinitialise ton mot de passe Gamestackr.",
    noindex: true,
  });
}

export default function MotDePasseOublieRoute() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState<"request" | "confirm">("request");
  const [email, setEmail] = useState(() => searchParams.get("email") ?? "");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const reduceMotion = useReducedMotion();

  const requestReset = api.useRequestPasswordReset();
  const confirmReset = api.useConfirmPasswordReset();

  // Décrémente le cooldown de renvoi chaque seconde tant qu'il est actif.
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (cooldown <= 0) return;
    intervalRef.current = setInterval(() => {
      setCooldown((c) => (c <= 1 ? 0 : c - 1));
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [cooldown]);

  const handleRequest = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    requestReset.mutate(
      { email: email.trim() },
      {
        // Réponse anti-énumération côté serveur : message neutre, on bascule
        // toujours sur l'étape de confirmation quel que soit l'existence du compte.
        onSuccess: () => {
          notify.success("Si un compte existe, un code a été envoyé.");
          setStep("confirm");
        },
        onError: () => notify.error("Impossible d'envoyer le code. Réessaie."),
      },
    );
  };

  const handleResend = () => {
    if (!email.trim() || cooldown > 0) return;
    requestReset.mutate(
      { email: email.trim() },
      {
        // Message neutre anti-énumération — même logique que verifier-email.
        onSuccess: () => {
          notify.success("Si un compte existe, un nouveau code a été envoyé.");
          setCooldown(RESEND_COOLDOWN_SECONDS);
        },
        onError: () => notify.error("Impossible d'envoyer le code. Réessaie."),
      },
    );
  };

  const handleConfirm = (e: FormEvent) => {
    e.preventDefault();
    setFieldError(null);
    if (!email.trim() || code.length !== 6 || !newPassword) return;
    confirmReset.mutate(
      { email: email.trim(), code, new_password: newPassword },
      {
        onSuccess: () => {
          notify.success("Mot de passe réinitialisé. Connecte-toi.");
          navigate("/login", { replace: true });
        },
        onError: (err) => {
          // Le backend renvoie 400 avec `{ new_password: [...] }` (mdp trop
          // faible) ou un code invalide. On affiche le message lisible.
          setFieldError("Code invalide ou mot de passe trop faible.");
          notify.error(err);
        },
      },
    );
  };

  // Variants Framer Motion pour la transition request → confirm.
  const slideVariants = {
    enter: { opacity: 0, x: reduceMotion ? 0 : 20 },
    center: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: reduceMotion ? 0 : -20 },
  };

  const isConfirm = step === "confirm";
  const canConfirm =
    Boolean(email.trim()) && code.length === 6 && newPassword.length > 0 && !confirmReset.isPending;
  // A11y : focus initial sur le 1er champ à compléter — le code si l'e-mail
  // est déjà rempli (cas nominal venant de l'écran « request »), sinon l'e-mail.
  const emailPrefilled = Boolean(email.trim());

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <AuthBackdrop />

      <div className="auth-glass-card relative z-10 w-full max-w-sm">
        <AnimatePresence mode="wait">
          {isConfirm ? (
            <motion.div
              key="confirm"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <form onSubmit={handleConfirm}>
                <AuthWordmark />

                <AuthPageHeader
                  icon={KeyRound}
                  title="Nouveau mot de passe"
                  subtitle="Saisis le code reçu par e-mail et choisis un nouveau mot de passe."
                  eyebrow="Étape 2 sur 2"
                />

                <label className="mb-4 block">
                  <span className="mb-2 block font-medium text-sm text-text-muted">
                    Adresse e-mail
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoCapitalize="off"
                    autoCorrect="off"
                    autoComplete="email"
                    // biome-ignore lint/a11y/noAutofocus: focus initial maîtrisé sur le 1er champ à compléter (a11y).
                    autoFocus={!emailPrefilled}
                    className="h-12 w-full rounded-card border border-bg-divider bg-bg-card px-4 text-base text-text outline-none placeholder:text-text-dim focus:border-accent-to"
                  />
                </label>

                {/* biome-ignore lint/a11y/noLabelWithoutControl: AuthOtpInput rend l'<input> associé (association implicite par imbrication) — Biome ne traverse pas le composant. */}
                <label className="mb-4 block">
                  <span className="mb-2 block font-medium text-sm text-text-muted">
                    Code de vérification
                  </span>
                  <AuthOtpInput
                    value={code}
                    hasError={Boolean(fieldError)}
                    onChange={(v) => {
                      setCode(v);
                      if (fieldError) setFieldError(null);
                    }}
                    autoFocus={emailPrefilled}
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block font-medium text-sm text-text-muted">
                    Nouveau mot de passe
                  </span>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    className="h-12 w-full rounded-card border border-bg-divider bg-bg-card px-4 text-base text-text outline-none placeholder:text-text-dim focus:border-accent-to"
                  />
                </label>
                <PasswordStrengthMeter password={newPassword} />

                {fieldError ? (
                  <p role="alert" className="mt-3 text-sm text-status-error">
                    {fieldError}
                  </p>
                ) : null}

                <div className="mt-8">
                  <GradientButton
                    type="submit"
                    label="Réinitialiser"
                    loading={confirmReset.isPending}
                    disabled={!canConfirm}
                  />
                </div>

                {/* Renvoi de code avec cooldown — même pattern que verifier-email. */}
                <p className="mt-6 text-center text-sm text-text-muted">
                  Vous n'avez pas reçu de code ?{" "}
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={!email.trim() || cooldown > 0 || requestReset.isPending}
                    className="text-accent-to underline-offset-2 hover:underline disabled:cursor-default disabled:text-text-dim disabled:no-underline"
                  >
                    Renvoyer un code
                    {cooldown > 0 ? (
                      <span className="text-meta ml-1.5 rounded-pill bg-bg-chip px-2 py-0.5">
                        {cooldown}s
                      </span>
                    ) : null}
                  </button>
                </p>

                <p className="mt-4 text-center text-sm text-text-muted">
                  <Link to="/login" className="text-accent-to underline-offset-2 hover:underline">
                    Retour à la connexion
                  </Link>
                </p>
              </form>
            </motion.div>
          ) : (
            <motion.div
              key="request"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <form onSubmit={handleRequest}>
                <AuthWordmark />

                <AuthPageHeader
                  icon={Mail}
                  title="Mot de passe oublié"
                  subtitle="Indique ton adresse e-mail : si un compte existe, on t'envoie un code pour réinitialiser ton mot de passe."
                  eyebrow="Étape 1 sur 2"
                />

                <label className="block">
                  <span className="mb-2 block font-medium text-sm text-text-muted">
                    Adresse e-mail
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoCapitalize="off"
                    autoCorrect="off"
                    autoComplete="email"
                    placeholder="toi@exemple.fr"
                    className="h-12 w-full rounded-card border border-bg-divider bg-bg-card px-4 text-base text-text outline-none placeholder:text-text-dim focus:border-accent-to"
                  />
                </label>

                <div className="mt-8">
                  <GradientButton
                    type="submit"
                    label="Envoyer un code"
                    loading={requestReset.isPending}
                    disabled={!email.trim() || requestReset.isPending}
                  />
                </div>

                <p className="mt-6 text-center text-sm text-text-muted">
                  Vous avez déjà reçu un code ?{" "}
                  <button
                    type="button"
                    onClick={() => setStep("confirm")}
                    className="text-accent-to underline-offset-2 hover:underline"
                  >
                    Passer à l'étape suivante
                  </button>
                </p>

                <p className="mt-4 text-center text-sm text-text-muted">
                  <Link to="/login" className="text-accent-to underline-offset-2 hover:underline">
                    Retour à la connexion
                  </Link>
                </p>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
