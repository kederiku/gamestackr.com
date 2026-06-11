import { KeyRound } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "@/api/queries";
import { PasswordStrengthMeter } from "@/auth/PasswordStrengthMeter";
import { GradientButton } from "@/components/GradientButton";
import { ICON_SIZE } from "@/lib/icons";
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
 * STRUCTURE : carte centrée (hors AppLayout, comme login/register). En `request` :
 *   champ e-mail + CTA. En `confirm` : e-mail (modifiable), code 6 chiffres,
 *   nouveau mot de passe + `PasswordStrengthMeter`.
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

  const requestReset = api.useRequestPasswordReset();
  const confirmReset = api.useConfirmPasswordReset();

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

  if (step === "confirm") {
    const canConfirm =
      Boolean(email.trim()) &&
      code.length === 6 &&
      newPassword.length > 0 &&
      !confirmReset.isPending;
    // A11y : focus initial sur le 1er champ à compléter — le code si l'e-mail
    // est déjà rempli (cas nominal venant de l'écran « request »), sinon l'e-mail.
    const emailPrefilled = Boolean(email.trim());
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg px-4 py-10">
        <form onSubmit={handleConfirm} className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center">
            <div className="mb-3 flex size-16 items-center justify-center rounded-2xl bg-bg-elevated">
              <KeyRound size={ICON_SIZE.hero} className="text-accent-to" strokeWidth={2} />
            </div>
            <h1 className="font-bold text-2xl text-text">Nouveau mot de passe</h1>
            <p className="mt-2 text-center text-sm text-text-muted">
              Saisis le code reçu par e-mail et choisis un nouveau mot de passe.
            </p>
          </div>

          <label className="mb-4 block">
            <span className="mb-2 block font-medium text-sm text-text-muted">Adresse e-mail</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="email"
              // biome-ignore lint/a11y/noAutofocus: focus initial maîtrisé sur le 1er champ à compléter (a11y).
              autoFocus={!emailPrefilled}
              className="h-12 w-full rounded-xl bg-bg-elevated px-4 text-base text-text outline-none placeholder:text-text-dim focus:ring-2 focus:ring-accent-to/40"
            />
          </label>

          <label className="mb-4 block">
            <span className="mb-2 block font-medium text-sm text-text-muted">
              Code de vérification
            </span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              maxLength={6}
              placeholder="123456"
              // biome-ignore lint/a11y/noAutofocus: focus initial maîtrisé sur le 1er champ à compléter (a11y).
              autoFocus={emailPrefilled}
              className="h-12 w-full rounded-xl bg-bg-elevated px-4 text-center text-2xl text-text tracking-[0.4em] outline-none placeholder:text-text-dim placeholder:tracking-normal focus:ring-2 focus:ring-accent-to/40"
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
              className="h-12 w-full rounded-xl bg-bg-elevated px-4 text-base text-text outline-none placeholder:text-text-dim focus:ring-2 focus:ring-accent-to/40"
            />
          </label>
          <PasswordStrengthMeter password={newPassword} />

          {fieldError ? (
            <p role="alert" className="mt-3 text-red-400 text-sm">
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

          <p className="mt-6 text-center text-sm text-text-muted">
            <Link to="/login" className="text-accent-to underline-offset-2 hover:underline">
              Retour à la connexion
            </Link>
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4 py-10">
      <form onSubmit={handleRequest} className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center">
          <div className="mb-3 flex size-16 items-center justify-center rounded-2xl bg-bg-elevated">
            <KeyRound size={ICON_SIZE.hero} className="text-accent-to" strokeWidth={2} />
          </div>
          <h1 className="font-bold text-2xl text-text">Mot de passe oublié</h1>
          <p className="mt-2 text-center text-sm text-text-muted">
            Indique ton adresse e-mail : si un compte existe, on t'envoie un code pour réinitialiser
            ton mot de passe.
          </p>
        </div>

        <label className="block">
          <span className="mb-2 block font-medium text-sm text-text-muted">Adresse e-mail</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="email"
            placeholder="toi@exemple.fr"
            className="h-12 w-full rounded-xl bg-bg-elevated px-4 text-base text-text outline-none placeholder:text-text-dim focus:ring-2 focus:ring-accent-to/40"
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
          J'ai déjà un code ?{" "}
          <button
            type="button"
            onClick={() => setStep("confirm")}
            className="text-accent-to underline-offset-2 hover:underline"
          >
            Saisir le code
          </button>
        </p>

        <p className="mt-4 text-center text-sm text-text-muted">
          <Link to="/login" className="text-accent-to underline-offset-2 hover:underline">
            Retour à la connexion
          </Link>
        </p>
      </form>
    </div>
  );
}
