import type { components } from "@gamestackr/api-types";
import { memo } from "react";
import { GameCard } from "./GameCard";

type Asset = components["schemas"]["Asset"];

interface GameCardGridProps {
  slug: string;
  name: string;
  assets?: Asset[];
  width: number;
}

/** Variante "grille" du GameCard : titre sur 2 lignes au lieu d'1. La largeur
 *  est requise (calculée par le parent depuis useWindowDimensions). */
function GameCardGridComponent(props: GameCardGridProps) {
  return <GameCard {...props} nameLines={2} />;
}

export const GameCardGrid = memo(GameCardGridComponent);
