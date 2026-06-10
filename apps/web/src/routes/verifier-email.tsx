import { CircleCheck, CircleX, Gamepad2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { api } from "@/api/queries";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { ICON_SIZE } from "@/lib/icons";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";
import { pageMeta } from "@/lib/routeMeta";

/**
 * Landing de vérification d'e-mail : `/verifier-email?token=...`. Au montage,
 * appelle l'API pour activer le compte (double opt-in), puis affiche le résultat
 * + un lien de connexion. Le lien provient de l'e-mail envoyé à l'inscription.
 */
/** Landing tokenisée → jamais de cache partagé. */
export const headers = privateNoCacheHeaders;

/** Landing tokenisée (`?token=`) → noindex, follow. */
export function meta() {
  return pageMeta({ title: "Vérification de l'e-mail", noindex: true });
}

export default function VerifierEmailRoute() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const verify = api.useVerifyEmail();
  // Garde StrictMode : ne déclenche la mutation qu'une fois.
  const firedRef = useRef(false);

  useEffect(() => {
    if (firedRef.current || !token) return;
    firedRef.current = true;
    verify.mutate({ token });
  }, [token, verify]);

  const status = !token
    ? "missing"
    : verify.isPending || verify.isIdle
      ? "pending"
      : verify.isSuccess
        ? "success"
        : "error";

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4 py-10">
      <div className="w-full max-w-sm text-center">
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-bg-elevated">
          {status === "success" ? (
            <CircleCheck size={ICON_SIZE.hero} className="text-green-400" strokeWidth={2} />
          ) : status === "error" || status === "missing" ? (
            <CircleX size={ICON_SIZE.hero} className="text-red-400" strokeWidth={2} />
          ) : (
            <Gamepad2 size={ICON_SIZE.hero} className="text-accent-to" strokeWidth={2} />
          )}
        </div>

        {status === "pending" ? (
          <>
            <h1 className="font-bold text-2xl text-text">Vérification en cours…</h1>
            <div className="mt-4 flex justify-center">
              <LoadingSpinner size="md" />
            </div>
          </>
        ) : status === "success" ? (
          <>
            <h1 className="font-bold text-2xl text-text">Adresse vérifiée 🎉</h1>
            <p className="mt-2 text-sm text-text-muted">
              Ton compte est activé. Tu peux maintenant te connecter.
            </p>
            <p className="mt-6">
              <Link
                to="/login"
                className="inline-flex h-11 items-center rounded-xl bg-accent-to px-5 font-semibold text-sm text-white transition-opacity hover:opacity-90"
              >
                Se connecter
              </Link>
            </p>
          </>
        ) : (
          <>
            <h1 className="font-bold text-2xl text-text">Lien invalide ou expiré</h1>
            <p className="mt-2 text-sm text-text-muted">
              Ce lien de vérification n'est plus valide. Demande un nouvel e-mail depuis la page
              d'inscription.
            </p>
            <p className="mt-6 text-sm text-text-muted">
              <Link to="/register" className="text-accent-to underline-offset-2 hover:underline">
                Retour à l'inscription
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
