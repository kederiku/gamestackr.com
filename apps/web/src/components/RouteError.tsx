import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ServiceMessage } from "@/components/ServiceMessage";

/** Le titre du document et le message visible décrivent la même erreur. */
export function routeErrorContent(error: unknown) {
  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      return {
        title: typeof error.data?.title === "string" ? error.data.title : "Page introuvable",
        description: "Cette page n'existe pas ou a été déplacée.",
        noindex: true,
      };
    }
    if (error.status === 503) {
      return {
        title: "Catalogue temporairement indisponible",
        description: "Impossible de charger cette page pour le moment. Réessaie dans un instant.",
      };
    }
    if (error.status === 401) {
      return {
        title: "Accès non autorisé",
        description: "Connecte-toi pour accéder à cette page.",
        noindex: true,
      };
    }
  }
  return {
    title: "Quelque chose s'est mal passé",
    description:
      "Une erreur inattendue est survenue. Rafraîchir la page peut résoudre le problème.",
  };
}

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
 */
export function RouteError() {
  const error = useRouteError();
  const status = isRouteErrorResponse(error) ? error.status : undefined;

  const { title, description } = routeErrorContent(error);

  return (
    <ServiceMessage title={title} description={description}>
      {status === 404 ? (
        <Link className="action-primary" to="/browse">
          Explorer le catalogue
        </Link>
      ) : status === 401 ? (
        <Link className="action-primary" to="/login">
          Se connecter
        </Link>
      ) : (
        <PrimaryButton label="Rafraîchir la page" onClick={() => window.location.reload()} />
      )}
      <Link to="/" className="action-secondary">
        Retour à l'accueil
      </Link>
    </ServiceMessage>
  );
}
