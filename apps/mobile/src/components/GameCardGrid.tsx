import type { components } from "@gamestackr/api-types";
import { memo } from "react";
import { GameCard } from "./GameCard";

type Asset = components["schemas"]["Asset"];
type CategoryEnum = components["schemas"]["CategoryEnum"];

interface GameCardGridProps {
  slug: string;
  name: string;
  assets?: Asset[];
  /** Année de sortie — strip bas-gauche du poster (cf. GameCard). */
  year?: number | null;
  /** Catégorie — chip haut-droite si ≠ MAIN_GAME (cf. GameCard). */
  category?: CategoryEnum | null;
  width: number;
}

/** Variante "grille" du GameCard : titre sur 2 lignes au lieu d'1. La largeur
 *  est requise (calculée par le parent depuis useWindowDimensions). */
function GameCardGridComponent(props: GameCardGridProps) {
  return <GameCard {...props} nameLines={2} />;
}

export const GameCardGrid = memo(GameCardGridComponent);
