import { AlertTriangle } from "lucide-react";
import { isRouteErrorResponse, useNavigate, useRouteError } from "react-router";
import { EmptyState } from "@/components/EmptyState";
import { GradientButton } from "@/components/GradientButton";

/**
 * Fallback générique pour les erreurs de routing — rendu par les `ErrorBoundary`
 * de `root.tsx` (racine) ET de `routes/_layout.tsx` (shell app). En framework
 * mode, une route rend son Component OU son ErrorBoundary : c'est la boundary de
 * `_layout` qui re-pose Header/Footer autour de cet écran pour préserver le
 * chrome sur les ~27 routes enfants (cf. `routes/_layout.tsx`).
 *
 * WHY : sans ErrorBoundary, une erreur dans une route lazy/render React
 *   Router démonte l'arbre depuis le shell — page blanche complète, plus
 *   de Header/Footer, pas de bouton retour. Cet écran intercepte les erreurs
 *   de chargement (chunk error) ET les throws synchrones du render (route
 *   component qui crash), et expose un titre/desc selon la nature de l'erreur.
 * STRUCTURE :
 *   - `useRouteError()` : récupère l'erreur (Response | Error | unknown)
 *   - `isRouteErrorResponse` distingue les Response (404/500 d'un `loader`)
 *     des erreurs JS classiques. Influence le message/titre affiché.
 *   - `EmptyState` icône AlertTriangle + titre/desc localisés
 *   - 2 actions : Rafraîchir la page + Retour à l'accueil
 * DEPS : react-router (useRouteError, useNavigate, isRouteErrorResponse),
 *   `EmptyState` + `GradientButton`.
 */
export function RouteError() {
  const error = useRouteError();
  const navigate = useNavigate();

  // Status + label dérivés de la nature de l'erreur. Les Response viennent
  // typiquement d'un `loader`/`action` React Router (404 d'une ressource,
  // 401 propagée, etc.). Les autres sont des throws du render (bug du code,
  // chunk import dynamique échoué, etc.).
  const isResponse = isRouteErrorResponse(error);
  const status = isResponse ? error.status : null;

  const title =
    status === 404
      ? "Page introuvable"
      : status === 401
        ? "Accès non autorisé"
        : "Quelque chose s'est mal passé";

  const description =
    status === 404
      ? "Cette page n'existe pas ou a été déplacée."
      : status === 401
        ? "Vous devez être connecté pour accéder à cette page."
        : "Une erreur inattendue est survenue. Rafraîchir la page peut résoudre le problème.";

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4">
      <EmptyState icon={AlertTriangle} title={title} description={description} />
      <div className="mt-2 flex w-full max-w-xs flex-col gap-2">
        <GradientButton label="Rafraîchir la page" onClick={() => window.location.reload()} />
        <button
          type="button"
          onClick={() => navigate("/")}
          className="h-10 w-full rounded-xl px-4 font-medium text-sm text-text-muted transition-colors hover:bg-bg-elevated hover:text-text"
        >
          Retour à l'accueil
        </button>
      </div>
    </div>
  );
}
