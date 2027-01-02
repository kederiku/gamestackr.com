import { Navigate, Outlet, useLocation } from "react-router";
import { ApiError, isUnauthorized } from "@/api/client";
import { api } from "@/api/queries";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { RetryNotice } from "@/components/LoadMore";
import { QueryError } from "@/components/QueryError";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";

/** Routes auth-only → jamais de cache partagé (surcharge le public de `_layout`). */
export const headers = privateNoCacheHeaders;

export default function ProtectedRoute() {
  return (
    <div className="personal-page">
      <SessionGate />
    </div>
  );
}

function SessionGate() {
  const location = useLocation();
  const session = api.useMe();

  if (isUnauthorized(session.error)) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  if (session.isPending && !session.isPaused) {
    return <LoadingSpinner size="lg" label="Vérification de ta session" fullHeight />;
  }

  const status = session.error instanceof ApiError ? session.error.status : undefined;
  const temporary = status === undefined || status === 408 || status === 429 || status >= 500;
  if (!session.data || (session.isError && !temporary)) {
    return (
      <QueryError
        fullHeight
        title="Impossible de vérifier ta session"
        description="Vérifie ta connexion et réessaie pour accéder à ton compte."
        onRetry={session.refetch}
      />
    );
  }

  // Une panne de relecture ne doit pas démonter les formulaires en cours,
  // notamment le dialogue qui affiche les codes de secours une seule fois.
  return (
    <>
      {session.isRefetchError || session.isPaused ? (
        <div className="page-shell max-w-5xl">
          <RetryNotice
            message="Impossible d’actualiser ton profil. Certaines informations peuvent avoir changé."
            onRetry={() => session.refetch({ cancelRefetch: false })}
          />
        </div>
      ) : null}
      <Outlet />
    </>
  );
}
