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

/**
 * Bouton "Surprends-moi" — pick aléatoire parmi les jeux chargés du Browse.
 *
 * WHY : feature de découverte ludique, type "Spotify Daily Mix" / Netflix
 *   "Lecture aléatoire". Donne envie d'explorer le catalogue sans idée
 *   précise. Crucial : respecte les filtres actifs — un utilisateur qui a
 *   filtré "RPG + 2020+" obtient un RPG récent random, pas un FPS de 1995
 *   (random global tuerait la valeur du filtrage). Visible uniquement sur
 *   desktop (label "Surprends-moi" caché sur mobile via `hidden sm:inline`,
 *   l'icône reste).
 * STRUCTURE :
 *   - Pick `games[Math.floor(Math.random() * games.length)]` parmi les
 *     jeux DÉJÀ chargés en mémoire (1ère page + pages infinite scroll)
 *   - Navigate `/games/<slug>` si pick OK
 *   - Disabled si `games.length === 0` (pas de pool)
 *   - Style aligné sur les autres pills de la sticky bar (h-10 rounded-pill
 *     bg-bg-chip + hover bg-bg-chip-active)
 * LIMITE ACCEPTÉE : pool restreint aux jeux déjà fetchés. Si seule la 1ère
 *   page est chargée (20 jeux), le random est sur 20. L'utilisateur qui
 *   veut plus de variété peut scroller pour charger plus de pages avant
 *   de cliquer. Alternative rejetée : endpoint backend `/games/random/`
 *   qui ignorerait les filtres ou demanderait de répliquer la logique de
 *   filtre côté backend dans cet endpoint — trop de complexité pour un
 *   bouton ludique.
 * DEPS : `useNavigate` (react-router), `cn`, icône Lucide `Shuffle`.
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
