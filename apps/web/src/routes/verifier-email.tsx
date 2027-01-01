import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { api } from "@/api/queries";
import { AuthCodeField } from "@/auth/AuthOtpInput";
import { AuthCodeActions, AuthFrame, AuthHeading } from "@/components/auth/AuthFrame";
import { PrimaryButton } from "@/components/PrimaryButton";
import { TextField } from "@/components/TextField";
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
  const codeErrorId = useId();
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
    <AuthFrame>
      <form onSubmit={handleSubmit}>
        <AuthHeading
          title="Vérifie ton e-mail"
          subtitle="Saisis le code reçu par e-mail pour activer ton compte."
          step={2}
        />

        <div className="mb-4">
          <TextField
            label="Adresse e-mail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="email"
            placeholder="toi@exemple.fr"
          />
        </div>

        <AuthCodeField
          autoFocus={Boolean(email.trim())}
          value={code}
          hasError={verify.isError}
          aria-describedby={verify.isError ? codeErrorId : undefined}
          onChange={(v) => {
            setCode(v);
            if (verify.isError) verify.reset();
          }}
        />

        {verify.isError ? (
          <p id={codeErrorId} role="alert" className="mt-3 text-sm text-status-error">
            Code invalide ou expiré. Vérifie ta saisie.
          </p>
        ) : null}

        <div className="mt-6">
          <PrimaryButton
            type="submit"
            label="Vérifier"
            loading={verify.isPending}
            disabled={!canSubmit}
          />
        </div>

        <AuthCodeActions
          label="Renvoyer un code"
          onClick={handleResend}
          disabled={!email.trim() || requestCode.isPending}
          cooldown={cooldown}
        />
      </form>
    </AuthFrame>
  );
}
