import { Compass } from "lucide-react";
import { useNavigate } from "react-router";
import { EmptyState } from "@/components/EmptyState";
import { GradientButton } from "@/components/GradientButton";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

/**
 * Page 404 `*` — catch-all des routes inconnues (typos URL).
 *
 * WHY : fallback rendu via le pattern `path: "*"` dans le router (cf.
 *   `apps/web/src/router.tsx` — dernière entrée du children array). UX
 *   simple et pas culpabilisante : empty state + CTA retour à l'accueil.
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

  // Titre/description explicites pour cette route catch-all. Le vrai statut
  // HTTP 404 reste hors de portée d'un SPA statique (o2switch sert index.html
  // en 200 pour toute route inconnue) — au moins le titre signale l'erreur.
  useDocumentMeta({
    title: "Page introuvable",
    description: "Cette page n'existe pas ou a été déplacée.",
  });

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
