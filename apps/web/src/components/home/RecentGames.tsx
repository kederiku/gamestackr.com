import type { Game } from "@gamestackr/api-client";
import { api } from "@/api/queries";
import { Carousel } from "@/components/Carousel";
import { RowHeading } from "./RowHeading";

/** Des jeux complets restent découvables même quand les derniers ajouts sont tous des DLC. */
export function RecentGames() {
  // La première page du panorama est déjà hydratée. Elle n’est équivalente
  // à la page filtrée que si aucun jeu n’en serait écarté.
  const { data, isLoading } = api.useGamesInfinite({ ordering: "-created_at" });
  const games = data?.pages[0]?.results;
  if (isLoading) return <RecentGamesRow />;
  if (games?.length && games.every((game) => game.category === "MAIN_GAME")) {
    return <RecentGamesRow games={games} />;
  }
  return <FilteredRecentGames />;
}

function FilteredRecentGames() {
  const { data, isLoading } = api.useGamesInfinite({
    ordering: "-created_at",
    category: "MAIN_GAME",
  });
  const games = data?.pages[0]?.results;
  if (!isLoading && !games?.length) return null;
  return <RecentGamesRow games={games} />;
}

function RecentGamesRow({ games }: { games?: Game[] }) {
  return (
    <section className="mb-9">
      <RowHeading title="Derniers jeux ajoutés" to="/browse" linkLabel="Voir le catalogue" />
      <Carousel games={games ?? []} isLoading={!games} label="Derniers jeux ajoutés" />
    </section>
  );
}
