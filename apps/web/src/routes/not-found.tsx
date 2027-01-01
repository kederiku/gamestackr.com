import { data, useNavigate } from "react-router";
import { PrimaryButton } from "@/components/PrimaryButton";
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
  const navigate = useNavigate();
  return (
    <ServiceMessage
      title="Page introuvable"
      description="Cette page n'existe pas ou a été déplacée."
    >
      <PrimaryButton label="Retour à l'accueil" onClick={() => navigate("/")} />
    </ServiceMessage>
  );
}
