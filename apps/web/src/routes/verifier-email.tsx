import { MailCheck } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "@/api/queries";
import { AuthBackdrop } from "@/auth/AuthBackdrop";
import { AuthOtpInput } from "@/auth/AuthOtpInput";
import { AuthPageHeader } from "@/auth/AuthPageHeader";
import { AuthWordmark } from "@/auth/AuthWordmark";
import { GradientButton } from "@/components/GradientButton";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";
import { pageMeta } from "@/lib/routeMeta";
import { notify } from "@/lib/toast";

/** Durée du cooldown avant de pouvoir renvoyer un code (anti-spam UI). */
const RESEND_COOLDOWN_SECONDS = 30;

/**
 * Écran de vérification d'e-mail PAR CODE : `/verifier-email?email=...`.
 *
 * WHY : l'activation ne passe plus par un lien tokenisé mais par un code à 6
 *   chiffres envoyé par e-mail (cf. `useRequestEmailCode` / `useVerifyEmail`).
 *   L'utilisateur saisit son e-mail (pré-rempli depuis le query param) + le
 *   code reçu. Le succès redirige vers la connexion. Un éventuel `?token=`
 *   legacy est ignoré.
 * STRUCTURE : carte glass (auth-glass-card) + AuthBackdrop, wordmark discret
 *   en haut puis icône contextuelle MailCheck. Shake sur erreur de code.
 */
/** Landing transactionnelle → jamais de cache partagé. */
export const headers = privateNoCacheHeaders;

/** Écran transactionnel (vérification) → noindex, follow. */
export function meta() {
  return pageMeta({ title: "Vérifier mon e-mail", noindex: true });
}

export default function VerifierEmailRoute() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(() => searchParams.get("email") ?? "");
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const verify = api.useVerifyEmail();
  const requestCode = api.useRequestEmailCode();

  // Décrémente le cooldown chaque seconde tant qu'il est actif.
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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || code.length !== 6) return;
    verify.mutate(
      { email: email.trim(), code },
      {
        onSuccess: () => {
          notify.success("Adresse vérifiée. Tu peux te connecter.");
          navigate("/login", { replace: true });
        },
        onError: () => notify.error("Code invalide ou expiré."),
      },
    );
  };

  const handleResend = () => {
    if (!email.trim() || cooldown > 0) return;
    requestCode.mutate(
      { email: email.trim() },
      {
        // Réponse anti-énumération côté serveur : message neutre.
        onSuccess: () => {
          notify.success("Si un compte existe, un nouveau code a été envoyé.");
          setCooldown(RESEND_COOLDOWN_SECONDS);
        },
        onError: () => notify.error("Impossible d'envoyer le code. Réessaie."),
      },
    );
  };

  const canSubmit = Boolean(email.trim()) && code.length === 6 && !verify.isPending;

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <AuthBackdrop />

      <div className="auth-glass-card relative z-10 w-full max-w-sm">
        <form onSubmit={handleSubmit}>
          {/* Wordmark discret en haut — sans tagline (page utilitaire) */}
          <AuthWordmark />

          <AuthPageHeader
            icon={MailCheck}
            title="Vérifie ton e-mail"
            subtitle="Saisis le code à 6 chiffres reçu par e-mail pour activer ton compte."
          />

          <label className="mb-4 block">
            <span className="mb-2 block font-medium text-sm text-text-muted">Adresse e-mail</span>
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

          {/* biome-ignore lint/a11y/noLabelWithoutControl: AuthOtpInput rend l'<input> associé (association implicite par imbrication) — Biome ne traverse pas le composant. */}
          <label className="block">
            <span className="mb-2 block font-medium text-sm text-text-muted">
              Code de vérification
            </span>
            <AuthOtpInput
              value={code}
              hasError={verify.isError}
              onChange={(v) => {
                setCode(v);
                if (verify.isError) verify.reset();
              }}
            />
          </label>

          {verify.isError ? (
            <p role="alert" className="mt-3 text-sm text-status-error">
              Code invalide ou expiré. Vérifie ta saisie.
            </p>
          ) : null}

          <div className="mt-8">
            <GradientButton
              type="submit"
              label="Vérifier"
              loading={verify.isPending}
              disabled={!canSubmit}
            />
          </div>

          <p className="mt-6 text-center text-sm text-text-muted">
            Pas reçu de code ?{" "}
            <button
              type="button"
              onClick={handleResend}
              disabled={!email.trim() || cooldown > 0 || requestCode.isPending}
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
      </div>
    </div>
  );
}
