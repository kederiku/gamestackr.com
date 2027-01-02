import { type FormEvent, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { api } from "@/api/queries";
import { AuthCodeField } from "@/auth/AuthOtpInput";
import { emailCodeErrors } from "@/auth/authErrors";
import { useCodeRequest } from "@/auth/useCodeRequest";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { AuthCodeActions, AuthFrame, AuthHeading } from "@/components/auth/AuthFrame";
import { PrimaryButton } from "@/components/PrimaryButton";
import { TextField } from "@/components/TextField";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";
import { pageMeta } from "@/lib/routeMeta";
import { notify } from "@/lib/toast";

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

  const verify = api.useVerifyEmail();
  const request = useCodeRequest(api.useRequestEmailCode());
  const errors = emailCodeErrors(request.error, verify.error);
  const pending = verify.isPending || request.isPending;
  const canSubmit = Boolean(email.trim()) && code.length === 6 && !pending;
  const clearFeedback = () => {
    if (verify.isError) verify.reset();
    request.clear();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    request.clear();
    verify.mutate(
      { email: email.trim(), code },
      {
        onSuccess: () => {
          notify.success("Adresse vérifiée. Tu peux te connecter.");
          navigate("/login", { replace: true });
        },
      },
    );
  };

  const handleResend = () => {
    if (verify.isError) verify.reset();
    request.send(email, () => setCode(""));
  };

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
            readOnly={pending}
            error={errors.email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearFeedback();
            }}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="email"
            placeholder="toi@exemple.fr"
          />
        </div>

        <AuthCodeField
          autoFocus={Boolean(email.trim())}
          value={code}
          readOnly={pending}
          error={errors.code}
          onChange={(v) => {
            setCode(v);
            clearFeedback();
          }}
        />

        {errors.general ? <AuthAlert>{errors.general}</AuthAlert> : null}

        <div className="mt-6">
          <PrimaryButton
            type="submit"
            label="Vérifier"
            loadingLabel="Vérification…"
            loading={verify.isPending}
            disabled={!canSubmit}
          />
        </div>

        <AuthCodeActions
          label="Renvoyer un code"
          onClick={handleResend}
          disabled={!email.trim() || verify.isPending}
          cooldown={request.cooldown}
          pending={request.isPending}
          sent={request.sent}
        />
      </form>
    </AuthFrame>
  );
}
