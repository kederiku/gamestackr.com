import type { components } from "@gamestackr/api-types";
import { Layers } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { FranchisesIndexListCard } from "@/components/franchise/FranchisesIndexListCard";
import { FranchisesIndexTopCard } from "@/components/franchise/FranchisesIndexTopCard";
import { CatalogSkeleton } from "@/components/taxonomy/CatalogSkeleton";
import { DirectoryIndex } from "@/components/taxonomy/DirectoryIndex";
import { HeroStat } from "@/components/taxonomy/HeroStat";
import { IndexLoadError } from "@/components/taxonomy/IndexLoadError";
import { normalizeSearch } from "@/lib/useIndexSearch";
import { useTaxonomyIndexFilter } from "@/lib/useTaxonomyIndexFilter";

type Franchise = components["schemas"]["Franchise"];

interface FranchisesIndexPageProps {
  items: Franchise[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
}

const TOP_COUNT = 12;
const matchFranchise = (f: Franchise & { slug: string }, q: string): boolean =>
  normalizeSearch(f.name).includes(q);

export function FranchisesIndexPage({
  items,
  isLoading,
  isError,
  onRetry,
}: FranchisesIndexPageProps) {
  const index = useTaxonomyIndexFilter<Franchise>(items, TOP_COUNT, matchFranchise);
  if (isLoading) return <CatalogSkeleton />;
  if (isError && !items?.length) return <IndexLoadError kind="franchises" onRetry={onRetry} />;

  const { sorted } = index;
  const totalGames = sorted.reduce((a, f) => a + (f.games_count ?? 0), 0);
  const yearsValid = sorted
    .flatMap((f) => [f.first_release_year, f.last_release_year])
    .filter((y): y is number => y != null && y > 0);
  const yearsCovered =
    yearsValid.length > 0 ? Math.max(...yearsValid) - Math.min(...yearsValid) : 0;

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
      renderRanked={(franchise) => (
        <FranchisesIndexTopCard key={franchise.id} franchise={franchise} />
      )}
      renderCard={(franchise) => <FranchisesIndexListCard franchise={franchise} />}
    />
  );
}
