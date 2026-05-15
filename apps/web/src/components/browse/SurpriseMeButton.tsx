import type { components } from "@gamestackr/api-types";
import { Shuffle } from "lucide-react";
import { useNavigate } from "react-router";
import { cn } from "@/lib/cn";

type Game = components["schemas"]["Game"];

interface SurpriseMeButtonProps {
  /** Liste des jeux actuellement chargés dans le Browse (potentiellement
   *  filtrés). On pick un random parmi eux et on navigue à sa fiche. */
  games: readonly Game[];
  className?: string;
}

/** Bouton "Surprends-moi" : navigue vers la fiche d'un jeu choisi au hasard
 * parmi les résultats actuels du Browse. Respecte les filtres actifs —
 * l'utilisateur qui a un filtre "RPG + 2020+" obtient un RPG récent random.
 *
 * Limite acceptée : pick uniquement parmi les jeux déjà fetchés (1ère page
 * + pages chargées via infinite scroll). Si seulement 1 page chargée et 5
 * jeux visibles, le pool de surprise est de 5. C'est OK — l'utilisateur
 * qui veut plus de variété peut scroller pour charger plus avant de cliquer.
 */
export function SurpriseMeButton({ games, className }: SurpriseMeButtonProps) {
  const navigate = useNavigate();
  const disabled = games.length === 0;

  const handleClick = () => {
    if (disabled) return;
    const random = games[Math.floor(Math.random() * games.length)];
    if (random?.slug) {
      navigate(`/games/${random.slug}`);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      aria-label="Découvrir un jeu au hasard parmi les résultats"
      className={cn(
        "flex h-10 items-center gap-1.5 rounded-pill bg-bg-chip px-3 font-medium text-sm text-text transition-colors hover:bg-bg-chip-active disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    >
      <Shuffle size={14} strokeWidth={2} aria-hidden="true" />
      <span className="hidden sm:inline">Surprends-moi</span>
    </button>
  );
}
