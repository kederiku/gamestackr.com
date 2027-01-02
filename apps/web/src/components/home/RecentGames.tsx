import { api } from "@/api/queries";
import { Carousel } from "@/components/Carousel";
import { RowHeading } from "./RowHeading";

/** Des jeux complets restent découvables même quand les derniers ajouts sont tous des DLC. */
export function RecentGames() {
  const { data } = api.useGamesInfinite({ ordering: "-created_at", category: "MAIN_GAME" });
  const games = data?.pages[0]?.results;
  if (!games?.length) return null;
  return (
    <section className="mb-9">
      <RowHeading title="Derniers jeux ajoutés" to="/browse" linkLabel="Voir le catalogue" />
      <Carousel games={games} label="Derniers jeux ajoutés" />
    </section>
  );
}
