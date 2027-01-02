import type { components } from "@gamestackr/api-types";
import { Layers } from "lucide-react";
import { useMemo } from "react";
import { EmptyState } from "@/components/EmptyState";
import { FranchisesIndexListCard } from "@/components/franchise/FranchisesIndexListCard";
import { FranchisesIndexTopCard } from "@/components/franchise/FranchisesIndexTopCard";
import { DirectoryIndex, DirectorySkeleton } from "@/components/taxonomy/DirectoryIndex";
import { HeroStat } from "@/components/taxonomy/HeroStat";
import { IndexLoadError } from "@/components/taxonomy/IndexLoadError";
import { useTaxonomyIndexFilter } from "@/lib/useTaxonomyIndexFilter";

type Franchise = components["schemas"]["Franchise"];

interface FranchisesIndexPageProps {
  items: Franchise[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
}

const TOP_COUNT = 12;
const renderRanked = (franchise: Franchise & { slug: string }) => (
  <FranchisesIndexTopCard key={franchise.id} franchise={franchise} />
);
const renderCard = (franchise: Franchise & { slug: string }) => (
  <FranchisesIndexListCard franchise={franchise} />
);

export function FranchisesIndexPage({
  items,
  isLoading,
  isError,
  onRetry,
}: FranchisesIndexPageProps) {
  const index = useTaxonomyIndexFilter<Franchise>(items, TOP_COUNT);
  const { sorted } = index;
  const { totalGames, yearsCovered } = useMemo(() => {
    let totalGames = 0;
    let first = Infinity;
    let last = 0;
    for (const franchise of sorted) {
      totalGames += franchise.games_count ?? 0;
      for (const year of [franchise.first_release_year, franchise.last_release_year]) {
        if (year == null || year <= 0) continue;
        first = Math.min(first, year);
        last = Math.max(last, year);
      }
    }
    return { totalGames, yearsCovered: last > first ? last - first : 0 };
  }, [sorted]);
  if (isLoading) return <DirectorySkeleton />;
  if (isError && !items?.length) return <IndexLoadError kind="franchises" onRetry={onRetry} />;

  return (
    <DirectoryIndex
      index={index}
      onRetry={isError ? onRetry : undefined}
      title="Franchises"
      sectionTitle="Toutes les franchises"
      breadcrumb="Franchises"
      singular="franchise"
      searchLabel="Rechercher une franchise"
      placeholder="Nom de franchise…"
      empty={
        <EmptyState
          icon={Layers}
          title="Aucune franchise"
          description="Pas encore de franchise dans le catalogue."
        />
      }
      noResults="Aucune franchise trouvée"
      stats={
        <>
          <HeroStat value={sorted.length} label="Franchises" />
          {totalGames > 0 ? <HeroStat value={totalGames} label="Jeux liés" /> : null}
          {yearsCovered > 0 ? <HeroStat value={yearsCovered} label="Années" /> : null}
        </>
      }
      renderRanked={renderRanked}
      renderCard={renderCard}
    />
  );
}
