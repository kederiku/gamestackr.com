import { memo } from "react";
import { GamePoster, type GamePosterProps } from "./GamePoster";

interface LetsPlayCardProps extends GamePosterProps {
  playlistId: number;
  playlistName?: string;
  firstVideoYoutubeId: string;
}

export const LetsPlayCard = memo(function LetsPlayCard({
  playlistId,
  playlistName,
  firstVideoYoutubeId,
  ...game
}: LetsPlayCardProps) {
  return (
    <GamePoster
      {...game}
      playlistName={playlistName}
      playHref={`/playlists/${playlistId}/videos/${firstVideoYoutubeId}`}
    />
  );
});
