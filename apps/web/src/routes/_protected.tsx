import { Navigate, Outlet, useLocation } from "react-router";
import { isUnauthorized } from "@/api/client";
import { api } from "@/api/queries";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { QueryError } from "@/components/QueryError";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";

/** Routes auth-only → jamais de cache partagé (surcharge le public de `_layout`). */
export const headers = privateNoCacheHeaders;

export default function ProtectedRoute() {
  const location = useLocation();
  const session = api.useMe();

  if (isUnauthorized(session.error)) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  if (session.isPending && !session.isPaused) {
    return <LoadingSpinner size="lg" label="Vérification de ta session" fullHeight />;
  }

  if (session.isError || !session.data) {
    return (
      <QueryError
        fullHeight
        title="Impossible de vérifier ta session"
        description="Vérifie ta connexion et réessaie pour accéder à ton compte."
        onRetry={session.refetch}
      />
    );
  }

  return <Outlet />;
}
