import { motion } from "framer-motion";
import { PackageX } from "lucide-react";
import { useParams } from "react-router";
import { useGame, useGamesByFranchise } from "@/api/queries";
import { Carousel } from "@/components/Carousel";
import { EmptyState } from "@/components/EmptyState";
import { GameHero } from "@/components/game-detail/GameHero";
import { GameTabs } from "@/components/game-detail/GameTabs";
import { TabAbout } from "@/components/game-detail/TabAbout";
import { TabPlaylists } from "@/components/game-detail/TabPlaylists";
import { TabVersions } from "@/components/game-detail/TabVersions";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function GameDetailRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: game, isLoading, isError } = useGame(slug);

  const primaryFranchise = game?.franchises?.[0];
  const { data: franchiseGames } = useGamesByFranchise(primaryFranchise?.id);

  const heroAsset = game?.assets?.find((a) => a.type === "HERO") ?? game?.assets?.[0];
  useDocumentMeta({
    title: game?.name,
    description: game?.description ?? undefined,
    ogImage: heroAsset?.image,
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (isError || !game) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <EmptyState
          icon={PackageX}
          title="Jeu introuvable"
          description="Ce jeu n'existe pas ou a été retiré du catalogue."
        />
      </div>
    );
  }

  const otherFranchiseGames = (franchiseGames?.results ?? []).filter((g) => g.id !== game.id);

  return (
    <div className="pb-12">
      <GameHero game={game} />
      <GameTabs
        playlists={<TabPlaylists gameId={game.id} />}
        about={<TabAbout game={game} />}
        versions={<TabVersions game={game} />}
      />

      {otherFranchiseGames.length > 0 && primaryFranchise ? (
        <motion.section
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className="mx-auto mt-8 max-w-4xl"
        >
          <h2 className="mb-3 px-4 font-semibold text-text-muted text-xs uppercase tracking-wider sm:px-6 lg:px-8">
            Plus de {primaryFranchise.name}
          </h2>
          <Carousel games={otherFranchiseGames} />
        </motion.section>
      ) : null}
    </div>
  );
}
