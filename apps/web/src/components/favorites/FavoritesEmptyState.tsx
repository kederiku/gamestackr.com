import type { FavoriteType } from "@gamestackr/api-client";
import type { LucideIcon } from "lucide-react";
import { Gamepad2, ListVideo, PackageOpen } from "lucide-react";
import { Link } from "react-router";
import { EmptyState } from "@/components/EmptyState";

export type FavoritesTab = "all" | FavoriteType;

/** Copywriting de l'état vide, contextualisé par onglet (greffe direction
 *  éditoriale/utilitaire) : « Aucun jeu » vs « Aucune playlist » plutôt qu'un
 *  message générique. */
const CONTENT: Record<FavoritesTab, { icon: LucideIcon; title: string; description: string }> = {
  all: {
    icon: PackageOpen,
    title: "Ta file est vide",
    description:
      "Sauvegarde des jeux et des Let's Play avec le bouton « Ajouter à ma file » pour les retrouver ici, sur tous tes appareils une fois connecté.",
  },
  game: {
    icon: Gamepad2,
    title: "Aucun jeu sauvegardé",
    description: "Les jeux que tu sauvegardes depuis le catalogue ou une fiche apparaîtront ici.",
  },
  playlist: {
    icon: ListVideo,
    title: "Aucune playlist sauvegardée",
    description: "Les Let's Play que tu ajoutes à ta file depuis le lecteur apparaîtront ici.",
  },
};

/** État vide de la page favoris — message + CTA adaptés à l'onglet actif. */
export function FavoritesEmptyState({ tab }: { tab: FavoritesTab }) {
  const { icon, title, description } = CONTENT[tab];
  return (
    <EmptyState
      icon={icon}
      title={title}
      description={description}
      action={
        <Link
          to="/browse"
          className="inline-flex h-11 items-center gap-2 rounded-button bg-gradient-to-r from-accent-from to-accent-to px-5 font-medium text-white transition-all hover:brightness-110"
        >
          Explorer le catalogue
        </Link>
      }
    />
  );
}
