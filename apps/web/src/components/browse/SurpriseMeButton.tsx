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

/** Tirage parmi les jeux déjà chargés, en tenant compte des filtres. */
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
      aria-label="Surprends-moi avec un jeu au hasard parmi les résultats"
      title="Surprends-moi"
      className={cn("action-primary size-11 p-0 lg:w-auto lg:px-4", className)}
    >
      <Shuffle size={18} aria-hidden="true" />
      <span className="hidden lg:inline">Surprends-moi</span>
    </button>
  );
}
