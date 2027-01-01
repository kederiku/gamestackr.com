import { Compass } from "lucide-react";
import { data, useNavigate } from "react-router";
import { EmptyState } from "@/components/EmptyState";
import { GradientButton } from "@/components/GradientButton";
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

/**
 * Page 404 `*` — catch-all des routes inconnues (typos URL).
 *
 * WHY : fallback rendu via le pattern `route("*", …)` dans `src/routes.ts`
 *   (dernière entrée). UX simple et pas culpabilisante : empty state + CTA
 *   retour à l'accueil.
 *   Les fiches absentes passent par le loader de leur route spécifique.
 * STRUCTURE :
 *   - Wrapper `min-h-[70vh]` centré (visuel calé sur l'esthétique des
 *     autres empty states fullHeight)
 *   - `EmptyState` avec icône Compass (boussole = "perdu, retrouve ton chemin")
 *   - `GradientButton` "Retour à l'accueil" qui navigate vers "/"
 * DEPS : `useNavigate` (react-router), `EmptyState` + `GradientButton`
 *   (composants frères).
 */
export default function NotFoundRoute() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4">
      <EmptyState
        icon={Compass}
        title="Page introuvable"
        description="Cette page n'existe pas ou a été déplacée."
      />
      <div className="mt-2 w-full max-w-xs">
        <GradientButton label="Retour à l'accueil" onClick={() => navigate("/")} />
      </div>
    </div>
  );
}
