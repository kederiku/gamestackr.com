import { Compass } from "lucide-react";
import { useNavigate } from "react-router";
import { EmptyState } from "@/components/EmptyState";
import { GradientButton } from "@/components/GradientButton";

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
