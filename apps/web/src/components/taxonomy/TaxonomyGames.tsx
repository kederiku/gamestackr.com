import { type Game, hasSlug } from "@gamestackr/api-client";
import { PackageX, ServerCrash } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { GameGrid } from "@/components/GameGrid";

interface TaxonomyGamesProps {
  games: Game[];
  isError: boolean;
  emptyDescription: string;
}

export function TaxonomyGames({ games, isError, emptyDescription }: TaxonomyGamesProps) {
  if (isError)
    return (
      <EmptyState
        icon={ServerCrash}
        title="Erreur de chargement"
        description="Impossible de récupérer les jeux pour l'instant. Réessaie dans un instant."
      />
    );
  const gamesWithSlug = games.filter(hasSlug);
  if (!gamesWithSlug.length)
    return (
      <EmptyState icon={PackageX} title="Aucun jeu pour le moment" description={emptyDescription} />
    );

  return (
    <GameGrid>
      {gamesWithSlug.map((game) => (
        <GameCardGrid
          key={game.id}
          slug={game.slug}
          name={game.name}
          assets={game.assets}
          year={game.first_release_year}
          category={game.category}
        />
      ))}
    </GameGrid>
  );
}
