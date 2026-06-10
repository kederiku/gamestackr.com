import { Navigate, Outlet, useLocation } from "react-router";
import { api } from "@/api/queries";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";

/** Routes auth-only → jamais de cache partagé (surcharge le public de `_layout`). */
export const headers = privateNoCacheHeaders;

/**
 * Garde d'authentification pour les routes privées — wrapper React Router.
 *
 * WHY : encapsule les enfants d'un sous-tree React Router qui exigent un
 *   utilisateur connecté (actuellement : seule `/profile`, mais le pattern
 *   est extensible pour de futures routes type `/settings`, `/library`).
 *   Si non-connecté, redirige vers `/login?next=<pathname>` en préservant
 *   la destination pour reprendre après le login (UX cruciale — sinon
 *   l'utilisateur perd ce qu'il essayait de faire). Si connecté, render
 *   `<Outlet>` qui laisse passer la route enfant.
 * STRUCTURE :
 *   - `api.useMe()` (TanStack) : isLoading / isError / data
 *   - `isLoading` → spinner full-page (anti-flash, attend la résolution)
 *   - `isError || !user` → `<Navigate to={loginUrlWithNext} replace />`
 *     (`replace` pour pas polluer l'historique browser avec une étape "page
 *     protégée") puis le user retombe sur la cible après login
 *   - Sinon → `<Outlet>` (laisse passer la route enfant)
 *   - `encodeURIComponent` sur le `next` pour préserver les query params
 *     de la destination (ex: `/profile?tab=settings` → on conserve le tab)
 * DEPS : `api.useMe()` (TanStack — cache partagé avec le reste de l'app, pas
 *   de re-fetch sauf invalidation par login/logout), `Navigate` + `Outlet`
 *   + `useLocation` react-router, `LoadingSpinner` composant frère.
 */
export default function ProtectedRoute() {
  const location = useLocation();
  const { data: user, isLoading, isError } = api.useMe();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (isError || !user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  return <Outlet />;
}
