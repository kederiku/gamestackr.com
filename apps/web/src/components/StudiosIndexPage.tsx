import type { components } from "@gamestackr/api-types";
import { Building2 } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { StudiosIndexListCard } from "@/components/studio/StudiosIndexListCard";
import { StudiosIndexTopCard } from "@/components/studio/StudiosIndexTopCard";
import { CatalogSkeleton } from "@/components/taxonomy/CatalogSkeleton";
import { DirectoryIndex } from "@/components/taxonomy/DirectoryIndex";
import { HeroStat } from "@/components/taxonomy/HeroStat";
import { IndexLoadError } from "@/components/taxonomy/IndexLoadError";
import { normalizeSearch } from "@/lib/useIndexSearch";
import { useTaxonomyIndexFilter } from "@/lib/useTaxonomyIndexFilter";

type Company = components["schemas"]["Company"];

interface StudiosIndexPageProps {
  items: Company[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
}

const TOP_COUNT = 12;
const matchStudio = (s: Company & { slug: string }, q: string): boolean =>
  normalizeSearch(s.name).includes(q) || normalizeSearch(s.country?.name ?? "").includes(q);

export function StudiosIndexPage({ items, isLoading, isError, onRetry }: StudiosIndexPageProps) {
  const index = useTaxonomyIndexFilter<Company>(items, TOP_COUNT, matchStudio);
  if (isLoading) return <CatalogSkeleton />;
  if (isError && !items?.length) return <IndexLoadError kind="studios" onRetry={onRetry} />;

  const { sorted } = index;
  const totalGames = sorted.reduce((a, s) => a + (s.games_count ?? 0), 0);
  const uniqueCountries = new Set(
    sorted.map((s) => s.country?.slug).filter((slug): slug is string => Boolean(slug)),
  ).size;

  return (
    <DirectoryIndex
      index={index}
      onRetry={isError ? onRetry : undefined}
      title="Studios & éditeurs"
      sectionTitle="Tous les studios"
      breadcrumb="Studios"
      singular="studio"
      searchLabel="Rechercher un studio ou un pays"
      placeholder="Studio ou pays…"
      empty={
        <EmptyState
          icon={Building2}
          title="Aucun studio"
          description="Pas encore de studio dans le catalogue."
        />
      }
      noResults="Aucun studio trouvé"
      stats={
        <>
          <HeroStat value={sorted.length} label="Studios" />
          {totalGames > 0 ? <HeroStat value={totalGames} label="Jeux référencés" /> : null}
          {uniqueCountries > 0 ? <HeroStat value={uniqueCountries} label="Pays" /> : null}
        </>
      }
      renderRanked={(studio) => <StudiosIndexTopCard key={studio.id} studio={studio} />}
      renderCard={(studio) => <StudiosIndexListCard studio={studio} />}
    />
  );
}
