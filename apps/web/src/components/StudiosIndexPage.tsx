import type { components } from "@gamestackr/api-types";
import { Building2 } from "lucide-react";
import { useMemo } from "react";
import { EmptyState } from "@/components/EmptyState";
import { StudiosIndexListCard } from "@/components/studio/StudiosIndexListCard";
import { StudiosIndexTopCard } from "@/components/studio/StudiosIndexTopCard";
import { DirectoryIndex, DirectorySkeleton } from "@/components/taxonomy/DirectoryIndex";
import { HeroStat } from "@/components/taxonomy/HeroStat";
import { IndexLoadError } from "@/components/taxonomy/IndexLoadError";
import { useTaxonomyIndexFilter } from "@/lib/useTaxonomyIndexFilter";

type Company = components["schemas"]["Company"];

interface StudiosIndexPageProps {
  items: Company[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
}

const TOP_COUNT = 12;
const countryName = (studio: Company) => studio.country?.name;
const renderRanked = (studio: Company & { slug: string }) => (
  <StudiosIndexTopCard key={studio.id} studio={studio} />
);
const renderCard = (studio: Company & { slug: string }) => <StudiosIndexListCard studio={studio} />;

export function StudiosIndexPage({ items, isLoading, isError, onRetry }: StudiosIndexPageProps) {
  const index = useTaxonomyIndexFilter<Company>(items, TOP_COUNT, countryName);
  const { sorted } = index;
  const { totalGames, uniqueCountries } = useMemo(() => {
    let totalGames = 0;
    const countries = new Set<string>();
    for (const studio of sorted) {
      totalGames += studio.games_count ?? 0;
      const country = studio.country?.slug;
      if (country) countries.add(country);
    }
    return { totalGames, uniqueCountries: countries.size };
  }, [sorted]);
  if (isLoading) return <DirectorySkeleton />;
  if (isError && !items?.length) return <IndexLoadError kind="studios" onRetry={onRetry} />;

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
      renderRanked={renderRanked}
      renderCard={renderCard}
    />
  );
}
