import { LEGAL_PATHS } from "@gamestackr/constants";
import { Gamepad2 } from "lucide-react";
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
 * Page de connexion — formulaire username/password.
 *
 * WHY : seule route hors `AppLayout` (pas de Header/Footer) — full-screen
 *   centré. Supporte `?next=<path>` pour rediriger après login (sanitisé
 *   contre les open-redirects via `safeNext`).
 * STRUCTURE : carte centrée, logo + h1, 2 champs (username/password) + CTA.
 * DEPS :
 *   - `api.useMe()` (redirect si déjà connecté)
 *   - `api.useLogin()` (mutation TanStack — toast success + navigate)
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
  const login = api.useLogin();
  const acceptTerms = api.useAcceptTerms();

  if (user) {
    return <Navigate to={next} replace />;
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate(
      { username, password },
      {
        onSuccess: () => {
          // Repli RGPD pour les comptes pré-existants (créés avant l'écran
          // d'inscription) : on enregistre l'acceptation des versions courantes
          // (idempotent côté serveur). Fire-and-forget, ne bloque pas l'UX.
          acceptTerms.mutate({ document_type: "terms" });
          acceptTerms.mutate({ document_type: "privacy" });
          notify.success("Connecté");
          navigate(next, { replace: true });
        },
        onError: () => notify.error("Identifiants incorrects"),
      },
    );
  };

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
            placeholder="••••••••"
            className="h-12 w-full rounded-xl bg-bg-elevated px-4 text-base text-text outline-none placeholder:text-text-dim focus:ring-2 focus:ring-accent-to/40"
          />
        </label>

        {login.isError ? (
          <p className="mt-3 text-red-400 text-sm">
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
