import { memo } from "react";
import { GamePoster } from "./GamePoster";

/** Une grille peut contenir des centaines de fiches. Aucun préchargement au survol. */
export const GameCardGrid = memo(GamePoster);
