import { data, Link } from "react-router";
import { ServiceMessage } from "@/components/ServiceMessage";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";
import { pageMeta } from "@/lib/routeMeta";

/** Conserve la page de retour à l'accueil avec un vrai statut HTTP 404. */
export const loader = () => data(null, { status: 404 });
export const headers = privateNoCacheHeaders;

export function meta() {
  return pageMeta({
    title: "Page introuvable",
    description: "Cette page n'existe pas ou a été déplacée.",
    noindex: true,
  });
}

export default function NotFoundRoute() {
  return (
    <ServiceMessage
      title="Page introuvable"
      description="Cette page n'existe pas ou a été déplacée."
    >
      <Link className="action-primary" to="/">
        Retour à l'accueil
      </Link>
    </ServiceMessage>
  );
}
