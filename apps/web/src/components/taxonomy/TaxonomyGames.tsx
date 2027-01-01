import { type Game, hasSlug } from "@gamestackr/api-client";
import { PackageX, ServerCrash } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { GameResults } from "@/components/GameResults";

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

  return <GameResults games={gamesWithSlug} />;
}
