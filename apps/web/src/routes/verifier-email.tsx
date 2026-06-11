import { Gamepad2 } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "@/api/queries";
import { GradientButton } from "@/components/GradientButton";
import { ICON_SIZE } from "@/lib/icons";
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
 * STRUCTURE : carte centrée (hors AppLayout, comme login/register), champ
 *   e-mail + champ code, bouton Vérifier, lien « renvoyer un code » avec
 *   cooldown UI (~30 s).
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
    <div className="flex min-h-screen items-center justify-center bg-bg px-4 py-10">
      <form onSubmit={handleSubmit} className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center">
          <div className="mb-3 flex size-16 items-center justify-center rounded-2xl bg-bg-elevated">
            <Gamepad2 size={ICON_SIZE.hero} className="text-accent-to" strokeWidth={2} />
          </div>
          <h1 className="font-bold text-2xl text-text">Vérifie ton e-mail</h1>
          <p className="mt-2 text-center text-sm text-text-muted">
            Saisis le code à 6 chiffres reçu par e-mail pour activer ton compte.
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
            placeholder="toi@exemple.fr"
            className="h-12 w-full rounded-xl bg-bg-elevated px-4 text-base text-text outline-none placeholder:text-text-dim focus:ring-2 focus:ring-accent-to/40"
          />
        </label>

        <label className="block">
          <span className="mb-2 block font-medium text-sm text-text-muted">
            Code de vérification
          </span>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
              if (verify.isError) verify.reset();
            }}
            maxLength={6}
            placeholder="123456"
            className="h-12 w-full rounded-xl bg-bg-elevated px-4 text-center text-2xl text-text tracking-[0.4em] outline-none placeholder:text-text-dim placeholder:tracking-normal focus:ring-2 focus:ring-accent-to/40"
          />
        </label>

        {verify.isError ? (
          <p role="alert" className="mt-3 text-red-400 text-sm">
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
            {cooldown > 0 ? `Renvoyer un code (${cooldown}s)` : "Renvoyer un code"}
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
