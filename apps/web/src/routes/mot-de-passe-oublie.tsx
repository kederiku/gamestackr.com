import { AnimatePresence, motion } from "framer-motion";
import { type FormEvent, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { api } from "@/api/queries";
import { AuthCodeField } from "@/auth/AuthOtpInput";
import { emailCodeErrors } from "@/auth/authErrors";
import { PasswordStrengthMeter } from "@/auth/PasswordStrengthMeter";
import { useAuthStepMotion } from "@/auth/useAuthStepMotion";
import { useCodeRequest } from "@/auth/useCodeRequest";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { AuthCodeActions, AuthFrame, AuthHeading } from "@/components/auth/AuthFrame";
import { PrimaryButton } from "@/components/PrimaryButton";
import { PasswordField, TextField } from "@/components/TextField";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";
import { pageMeta } from "@/lib/routeMeta";
import { notify } from "@/lib/toast";

/**
 * Réinitialisation de mot de passe par code — `/mot-de-passe-oublie`.
 *
 * WHY : un seul composant, deux sous-états (`useState`) — `request` (l'utilisateur
 *   saisit son e-mail, on déclenche l'envoi d'un code, message NEUTRE
 *   anti-énumération) puis `confirm` (e-mail pré-rempli + code + nouveau mot de
 *   passe avec indicateur de robustesse). Le succès redirige vers la connexion.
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
  const stepMotion = useAuthStepMotion();

  const request = useCodeRequest(api.useRequestPasswordReset());
  const confirmReset = api.useConfirmPasswordReset();
  const errors = emailCodeErrors(request.error, confirmReset.error);
  const pending = request.isPending || confirmReset.isPending;
  const canConfirm =
    Boolean(email.trim()) && code.length === 6 && newPassword.length > 0 && !pending;
  const clearFeedback = () => {
    if (confirmReset.isError) confirmReset.reset();
    request.clear();
  };

  const handleRequest = (e: FormEvent) => {
    e.preventDefault();
    request.send(email, () => setStep("confirm"));
  };

  const handleResend = () => {
    if (confirmReset.isError) confirmReset.reset();
    request.send(email, () => setCode(""));
  };

  const handleConfirm = (e: FormEvent) => {
    e.preventDefault();
    if (!canConfirm) return;
    request.clear();
    confirmReset.mutate(
      { email: email.trim(), code, new_password: newPassword },
      {
        onSuccess: () => {
          notify.success("Mot de passe réinitialisé. Connecte-toi.");
          navigate("/login", { replace: true });
        },
        onError: (error) => {
          // Le serveur a déjà consommé ce code avant de refuser le mot de passe.
          if (emailCodeErrors(null, error).password) setCode("");
        },
      },
    );
  };

  const isConfirm = step === "confirm";
  // A11y : focus initial sur le 1er champ à compléter — le code si l'e-mail
  // est déjà rempli (cas nominal venant de l'écran « request »), sinon l'e-mail.
  const emailPrefilled = Boolean(email.trim());

  return (
    <AuthFrame>
      <AnimatePresence initial={false} mode="wait">
        {isConfirm ? (
          <motion.div key="confirm" {...stepMotion}>
            <form onSubmit={handleConfirm}>
              <AuthHeading
                title="Nouveau mot de passe"
                subtitle="Saisis le code reçu par e-mail et choisis un nouveau mot de passe."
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
                  autoFocus={!emailPrefilled}
                />
              </div>

              <div className="mb-4">
                <AuthCodeField
                  value={code}
                  readOnly={pending}
                  error={errors.code}
                  onChange={(v) => {
                    setCode(v);
                    if (errors.code || errors.general) clearFeedback();
                  }}
                  autoFocus={emailPrefilled}
                />
              </div>

              <PasswordField
                label="Nouveau mot de passe"
                visibilityTarget="le nouveau mot de passe"
                value={newPassword}
                readOnly={pending}
                error={errors.password}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (errors.password || errors.general) clearFeedback();
                }}
                autoComplete="new-password"
              />
              <PasswordStrengthMeter password={newPassword} />

              {errors.general ? <AuthAlert>{errors.general}</AuthAlert> : null}

              <div className="mt-6">
                <PrimaryButton
                  type="submit"
                  label="Réinitialiser"
                  loadingLabel="Réinitialisation…"
                  loading={confirmReset.isPending}
                  disabled={!canConfirm}
                />
              </div>

              <AuthCodeActions
                label="Renvoyer un code"
                onClick={handleResend}
                disabled={!email.trim() || confirmReset.isPending}
                cooldown={request.cooldown}
                pending={request.isPending}
                sent={request.sent}
              />
            </form>
          </motion.div>
        ) : (
          <motion.div key="request" {...stepMotion}>
            <form onSubmit={handleRequest}>
              <AuthHeading
                title="Mot de passe oublié"
                subtitle="Indique ton adresse e-mail. Si un compte y est associé, tu recevras un code de vérification."
                step={1}
              />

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

              {errors.general ? <AuthAlert>{errors.general}</AuthAlert> : null}

              <div className="mt-6">
                <PrimaryButton
                  type="submit"
                  label="Envoyer un code"
                  loadingLabel="Envoi du code…"
                  loading={request.isPending}
                  disabled={!email.trim()}
                />
              </div>

              <AuthCodeActions
                label="J’ai déjà un code"
                disabled={pending}
                onClick={() => {
                  clearFeedback();
                  setStep("confirm");
                }}
              />
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthFrame>
  );
}
