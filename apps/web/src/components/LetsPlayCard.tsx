import { memo } from "react";
import { GamePoster, type GamePosterProps } from "./GamePoster";

interface LetsPlayCardProps extends GamePosterProps {
  playlistId: number;
  firstVideoYoutubeId: string;
}

export const LetsPlayCard = memo(function LetsPlayCard({
  playlistId,
  firstVideoYoutubeId,
  ...game
}: LetsPlayCardProps) {
  return (
    <GamePoster {...game} playHref={`/playlists/${playlistId}/videos/${firstVideoYoutubeId}`} />
  );
});
