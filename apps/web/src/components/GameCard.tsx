import { memo } from "react";
import { api } from "@/api/queries";
import { GamePoster, type GamePosterProps } from "./GamePoster";

export const GameCard = memo(function GameCard(props: GamePosterProps) {
  const prefetch = api.usePrefetchGame();
  return <GamePoster {...props} onIntent={() => prefetch(props.slug)} />;
});
