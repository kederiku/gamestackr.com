import { motion } from "framer-motion";
import { PackageX } from "lucide-react";
import { useParams } from "react-router";
import { useGame, useGamesByFranchise } from "@/api/queries";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/Breadcrumbs";
import { Carousel } from "@/components/Carousel";
import { EmptyState } from "@/components/EmptyState";
import { GameHero } from "@/components/game-detail/GameHero";
import { GameTabs } from "@/components/game-detail/GameTabs";
import { TabAbout } from "@/components/game-detail/TabAbout";
import { TabGames } from "@/components/game-detail/TabGames";
import { TabPlaylists } from "@/components/game-detail/TabPlaylists";
import { TabVersions } from "@/components/game-detail/TabVersions";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StructuredData } from "@/components/StructuredData";
import { buildBreadcrumbList, buildVideoGameSchema } from "@/lib/schemas";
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
    ogType: "article",
  });

  if (isLoading) {
    return <LoadingSpinner size="lg" fullHeight />;
  }

  if (isError || !game) {
    return (
      <EmptyState
        icon={PackageX}
        title="Jeu introuvable"
        description="Ce jeu n'existe pas ou a été retiré du catalogue."
        fullHeight
      />
    );
  }

  const otherFranchiseGames = (franchiseGames?.results ?? []).filter((g) => g.id !== game.id);
  const canonicalUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/games/${game.slug}`
      : `/games/${game.slug}`;

  // Breadcrumbs — on insère la franchise principale entre Explorer et le jeu
  // quand elle existe : maille mieux le SEO (les bots suivent le chemin
  // taxonomy → fiche) et donne du contexte à l'utilisateur.
  const breadcrumbs: BreadcrumbItem[] = [
    { name: "Accueil", path: "/" },
    { name: "Explorer", path: "/browse" },
    ...(primaryFranchise
      ? [{ name: primaryFranchise.name, path: `/franchises/${primaryFranchise.slug}` }]
      : []),
    { name: game.name },
  ];

  return (
    <div className="pb-12">
      <StructuredData data={buildVideoGameSchema(game, canonicalUrl)} />
      <StructuredData
        data={buildBreadcrumbList(
          breadcrumbs.map((b) => ({
            name: b.name,
            path: b.path ?? `/games/${game.slug}`,
          })),
        )}
      />
      <Breadcrumbs items={breadcrumbs} />
      <GameHero game={game} />
      <GameTabs
        game={game}
        games={<TabGames game={game} />}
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
