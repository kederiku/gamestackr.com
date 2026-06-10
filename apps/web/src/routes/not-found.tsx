import { Compass } from "lucide-react";
import { useNavigate } from "react-router";
import { EmptyState } from "@/components/EmptyState";
import { GradientButton } from "@/components/GradientButton";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";
import { pageMeta } from "@/lib/routeMeta";

/** Soft-404 (servie en 200) → privée/no-cache pour ne PAS polluer le micro-cache
 *  ni les caches partagés avec une entrée par URL inconnue. */
export const headers = privateNoCacheHeaders;

/**
 * Head SSR de la 404 : titre/description explicites rendus côté serveur (un
 * `meta` export, pas `useDocumentMeta` client-only) → un crawler reçoit bien
 * « Page introuvable » dans le HTML. Le vrai statut HTTP 404 reste hors portée
 * (React Router/Passenger sert ces routes en 200), mais le head est cohérent.
 */
export function meta() {
  return pageMeta({
    title: "Page introuvable",
    description: "Cette page n'existe pas ou a été déplacée.",
  });
}

/**
 * Page 404 `*` — catch-all des routes inconnues (typos URL).
 *
 * WHY : fallback rendu via le pattern `route("*", …)` dans `src/routes.ts`
 *   (dernière entrée). UX simple et pas culpabilisante : empty state + CTA
 *   retour à l'accueil.
 *   Pas de log côté client car le routing est purement client-side : un
 *   404 = typo URL utilisateur, pas une erreur backend à monitorer. Si
 *   le backend renvoyait un 404 pour une fiche jeu/studio/etc., c'est
 *   les routes spécifiques (`games.$slug`, etc.) qui le détectent et
 *   affichent leur propre `EmptyState` produit-spécifique ("Jeu
 *   introuvable", "Studio introuvable", etc.). Cette route 404 est donc
 *   réservée aux URLs qui ne matchent AUCUN pattern du router.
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
