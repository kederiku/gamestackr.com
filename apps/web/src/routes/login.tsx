import { LEGAL_PATHS } from "@gamestackr/constants";
import { Gamepad2, ShieldCheck } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { api } from "@/api/queries";
import { GradientButton } from "@/components/GradientButton";
import { ICON_SIZE } from "@/lib/icons";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";
import { pageMeta } from "@/lib/routeMeta";
import { notify } from "@/lib/toast";

function safeNext(raw: string | null): string {
  // Refuser les redirections externes ou vides — on accepte uniquement
  // un chemin interne commençant par "/" et différent de "/login".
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

  if (pendingToken) {
    return (
      <TwoFactorStep
        isPending={completeTwoFactor.isPending}
        isError={completeTwoFactor.isError}
        onBack={() => {
          setPendingToken(null);
          completeTwoFactor.reset();
        }}
        onSubmit={(payload) =>
          completeTwoFactor.mutate(
            { pendingToken, ...payload },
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
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm">
        <div className="mb-10 flex flex-col items-center">
          <div className="mb-3 flex size-16 items-center justify-center rounded-2xl bg-bg-elevated">
            <Gamepad2 size={ICON_SIZE.hero} className="text-accent-to" strokeWidth={2} />
          </div>
          <h1 className="font-bold text-3xl text-text">Gamestackr</h1>
          <p className="mt-1 text-sm text-text-muted">Votre catalogue de jeux</p>
        </div>

        <label className="mb-4 block">
          <span className="mb-2 block font-medium text-sm text-text-muted">Nom d'utilisateur</span>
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
            className="h-12 w-full rounded-xl bg-bg-elevated px-4 text-base text-text outline-none placeholder:text-text-dim focus:ring-2 focus:ring-accent-to/40"
          />
        </label>

        <label className="block">
          <span className="mb-2 block font-medium text-sm text-text-muted">Mot de passe</span>
          <input
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (login.isError) login.reset();
            }}
            autoComplete="current-password"
            placeholder="••••••••"
            className="h-12 w-full rounded-xl bg-bg-elevated px-4 text-base text-text outline-none placeholder:text-text-dim focus:ring-2 focus:ring-accent-to/40"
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
          <p role="alert" className="mt-3 text-red-400 text-sm">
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
          <Link to="/register" className="text-accent-to underline-offset-2 hover:underline">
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
    </div>
  );
}

interface TwoFactorStepProps {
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
 */
function TwoFactorStep({ isPending, isError, onBack, onSubmit, onChange }: TwoFactorStepProps) {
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
    <div className="flex min-h-screen items-center justify-center bg-bg px-4 py-10">
      <form onSubmit={handleSubmit} className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center">
          <div className="mb-3 flex size-16 items-center justify-center rounded-2xl bg-bg-elevated">
            <ShieldCheck size={ICON_SIZE.hero} className="text-accent-to" strokeWidth={2} />
          </div>
          <h1 className="font-bold text-2xl text-text">Vérification en deux étapes</h1>
          <p className="mt-2 text-center text-sm text-text-muted">
            {useRecovery
              ? "Saisis l'un de tes codes de secours."
              : "Saisis le code à 6 chiffres de ton application d'authentification."}
          </p>
        </div>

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
              className="h-12 w-full rounded-xl bg-bg-elevated px-4 text-center text-lg text-text tracking-widest outline-none placeholder:text-text-dim placeholder:tracking-normal focus:ring-2 focus:ring-accent-to/40"
            />
          </label>
        ) : (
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
                onChange();
              }}
              maxLength={6}
              placeholder="123456"
              className="h-12 w-full rounded-xl bg-bg-elevated px-4 text-center text-2xl text-text tracking-[0.4em] outline-none placeholder:text-text-dim placeholder:tracking-normal focus:ring-2 focus:ring-accent-to/40"
            />
          </label>
        )}

        {isError ? (
          <p role="alert" className="mt-3 text-red-400 text-sm">
            Code invalide. Réessaie.
          </p>
        ) : null}

        <div className="mt-8">
          <GradientButton
            type="submit"
            label="Valider"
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

        <p className="mt-4 text-center text-sm text-text-muted">
          <button
            type="button"
            onClick={onBack}
            className="text-text-muted underline-offset-2 hover:text-text hover:underline"
          >
            Retour
          </button>
        </p>
      </form>
    </div>
  );
}
